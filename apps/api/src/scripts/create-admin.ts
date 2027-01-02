import { createDatabaseClient, type DatabaseClient } from '@vcm/database/client';
import pino from 'pino';
import { type AdminCliInput, createAdminCommand } from '#/lib/db/bootstrap/create-admin.cli.ts';
import { CreateAdminError, createAdmin } from '#/lib/db/bootstrap/create-admin.ts';
import { createRedisService, type RedisService } from '#/lib/redis/redis.ts';
import { invalidateEmployeeListCache } from '#/modules/employee/employee.cache.ts';

const logger = pino(
	{
		level: process.env.LOG_LEVEL ?? 'info',
		base: { service: 'vcm-create-admin' },
	},
	pino.destination({ dest: 1, sync: true }),
);

// Piped passwords may end with one newline (for example from `echo`); strip it
// without touching any other character of the secret.
function stripTrailingNewline(raw: string): string {
	if (raw.endsWith('\r\n')) {
		return raw.slice(0, -2);
	}
	if (raw.endsWith('\n')) {
		return raw.slice(0, -1);
	}
	return raw;
}

async function readPipedPassword(): Promise<string> {
	const chunks: Buffer[] = [];
	for await (const chunk of process.stdin) {
		chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
	}
	return stripTrailingNewline(Buffer.concat(chunks).toString('utf8'));
}

// Read a single line with echo disabled so secrets never appear in the terminal or
// shell history. Raw mode is restored after each prompt.
function readHiddenLine(promptLabel: string): Promise<string> {
	return new Promise((resolve, reject) => {
		const stdin = process.stdin;
		const wasRaw = stdin.isRaw;
		stdin.setRawMode(true);
		stdin.resume();
		stdin.setEncoding('utf8');
		process.stderr.write(promptLabel);

		let value = '';
		const finish = (error?: Error) => {
			stdin.off('data', onData);
			stdin.setRawMode(wasRaw);
			stdin.pause();
			process.stderr.write('\n');
			if (error) {
				reject(error);
				return;
			}
			resolve(value);
		};
		const onData = (chunk: string) => {
			for (const char of chunk) {
				if (char === '\u0003') {
					finish(new Error('Aborted'));
					return;
				}
				if (char === '\r' || char === '\n') {
					finish();
					return;
				}
				if (char === '\u007f' || char === '\b') {
					value = value.slice(0, -1);
					continue;
				}
				value += char;
			}
		};
		stdin.on('data', onData);
	});
}

async function promptForPassword(): Promise<string> {
	const password = await readHiddenLine('Admin password: ');
	const confirmation = await readHiddenLine('Confirm password: ');
	if (password !== confirmation) {
		throw new CreateAdminError('Passwords do not match; admin was not created');
	}
	return password;
}

async function readAdminPassword(): Promise<string> {
	if (process.stdin.isTTY) {
		return promptForPassword();
	}
	const password = await readPipedPassword();
	if (password.length === 0) {
		throw new CreateAdminError('Password is missing on stdin', [
			'Run in a terminal to be prompted, or pipe the password on stdin (for example printf \'%s\' "$ADMIN_PW" | ... -T)',
			'Passwords are never accepted as command-line options',
		]);
	}
	return password;
}

// Report only host and database name so the operator can confirm the target
// without printing credentials from DATABASE_URL.
function describeDatabaseTarget(databaseUrl: string): string {
	try {
		const parsed = new URL(databaseUrl);
		const database = parsed.pathname.startsWith('/')
			? parsed.pathname.slice(1)
			: parsed.pathname;
		return `${parsed.hostname}:${parsed.port || '5432'}/${database}`;
	} catch {
		return 'unparseable DATABASE_URL';
	}
}

async function invalidateEmployeeCache(redisUrl: string): Promise<void> {
	let redis: RedisService | null = null;
	try {
		redis = createRedisService(redisUrl);
		await redis.ensureConnected();
		await invalidateEmployeeListCache(redis, logger);
	} catch (error) {
		// The admin row is already committed; stale list entries expire on TTL.
		logger.warn(
			{ error: error instanceof Error ? error.message : String(error) },
			'Employee list cache invalidation skipped; entries expire within 15 minutes',
		);
	} finally {
		if (redis !== null) {
			try {
				await redis.close();
			} catch {
				// Best-effort cleanup; the process is about to exit.
			}
		}
	}
}

async function run(input: AdminCliInput): Promise<void> {
	const password = await readAdminPassword();

	const databaseUrl = process.env.DATABASE_URL;
	if (typeof databaseUrl !== 'string' || databaseUrl.length === 0) {
		throw new CreateAdminError('DATABASE_URL is required');
	}

	const client: DatabaseClient = createDatabaseClient(databaseUrl);
	try {
		const result = await createAdmin(client, { ...input, password });

		if (result.action === 'created' && typeof process.env.REDIS_URL === 'string') {
			await invalidateEmployeeCache(process.env.REDIS_URL);
		}

		logger.info(
			{
				action: result.action,
				database: describeDatabaseTarget(databaseUrl),
				employee: result.employee,
				location: result.location,
			},
			result.action === 'dry-run'
				? 'Dry run complete; no rows were written'
				: 'ADMIN created successfully',
		);
	} finally {
		await client.$disconnect();
	}
}

createAdminCommand(run, process.env)
	.parseAsync(process.argv)
	.catch((error: unknown) => {
		if (error instanceof CreateAdminError) {
			logger.error({ details: error.details }, error.message);
		} else {
			logger.error(
				{
					error:
						error instanceof Error
							? { name: error.name, message: error.message }
							: String(error),
				},
				'Admin bootstrap failed',
			);
		}
		process.exitCode = 1;
	});
