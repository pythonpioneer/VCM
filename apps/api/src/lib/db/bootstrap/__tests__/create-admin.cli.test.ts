import { CommanderError } from 'commander';
import { describe, expect, it } from 'vitest';
import { type AdminCliInput, createAdminCommand } from '../create-admin.cli.ts';
import { CreateAdminError } from '../create-admin.ts';

const emptyEnv: NodeJS.ProcessEnv = {};

interface ParsedCommandResult {
	input: AdminCliInput | undefined;
	error: unknown;
	stdout: string;
	stderr: string;
}

async function runCommand(
	argv: readonly string[],
	env: NodeJS.ProcessEnv = emptyEnv,
): Promise<ParsedCommandResult> {
	let input: AdminCliInput | undefined;
	let stdout = '';
	let stderr = '';
	const command = createAdminCommand((resolved) => {
		input = resolved;
	}, env);

	// Prevent the test process from exiting and capture Commander's output.
	command.exitOverride();
	command.configureOutput({
		writeOut: (chunk) => {
			stdout += chunk;
		},
		writeErr: (chunk) => {
			stderr += chunk;
		},
	});

	let error: unknown;
	try {
		await command.parseAsync(['node', 'create-admin', ...argv]);
	} catch (caught) {
		error = caught;
	}

	return { input, error, stdout, stderr };
}

describe('createAdminCommand', () => {
	it('parses all supported flags and never includes a password', async () => {
		const { input, error } = await runCommand([
			'--code',
			'ADM-002',
			'--name',
			'Second Admin',
			'--email',
			'second@example.com',
			'--phone',
			'+91-9000000000',
			'--location-code',
			'WH-GGN',
			'--location-name',
			'Warehouse Gurugram',
			'--location-type',
			'WAREHOUSE',
			'--dry-run',
		]);

		expect(error).toBeUndefined();
		expect(input).toEqual({
			employeeCode: 'ADM-002',
			name: 'Second Admin',
			email: 'second@example.com',
			phone: '+91-9000000000',
			locationCode: 'WH-GGN',
			locationName: 'Warehouse Gurugram',
			locationType: 'WAREHOUSE',
			dryRun: true,
		});
		expect('password' in (input ?? {})).toBe(false);
	});

	it('falls back to ADMIN_* env variables when flags are omitted', async () => {
		const { input, error } = await runCommand([], {
			ADMIN_EMPLOYEE_CODE: 'ADM-005',
			ADMIN_NAME: 'Env Admin',
			ADMIN_EMAIL: 'env@example.com',
			ADMIN_PHONE: '12345',
			ADMIN_LOCATION_CODE: 'ST-NCR',
			ADMIN_LOCATION_NAME: 'Store NCR',
			ADMIN_LOCATION_TYPE: 'STORE',
			ADMIN_DRY_RUN: 'true',
		});

		expect(error).toBeUndefined();
		expect(input).toEqual({
			employeeCode: 'ADM-005',
			name: 'Env Admin',
			email: 'env@example.com',
			phone: '12345',
			locationCode: 'ST-NCR',
			locationName: 'Store NCR',
			locationType: 'STORE',
			dryRun: true,
		});
	});

	it('lets flags take precedence over env variables and dry-run env', async () => {
		const { input, error } = await runCommand(
			['--email', 'flag@example.com', '--location-code', 'WH-FLAG', '--dry-run'],
			{
				ADMIN_EMAIL: 'env@example.com',
				ADMIN_LOCATION_CODE: 'WH-ENV',
				ADMIN_DRY_RUN: 'not-a-boolean',
			},
		);

		expect(error).toBeUndefined();
		expect(input).toMatchObject({
			email: 'flag@example.com',
			locationCode: 'WH-FLAG',
			dryRun: true,
		});
	});

	it('renders help for --help and -h without invoking the handler', async () => {
		for (const flag of ['--help', '-h']) {
			const { input, error, stdout } = await runCommand([flag]);

			expect(input).toBeUndefined();
			expect(error).toBeInstanceOf(CommanderError);
			expect((error as CommanderError).exitCode).toBe(0);
			expect(stdout).toContain('--dry-run');
			expect(stdout).toContain('--location-code <code>');
			expect(stdout).toContain('DATABASE_URL');
			expect(stdout).toContain('Passwords are never accepted as command-line options');
		}
	});

	it('rejects unknown options and excess positional arguments', async () => {
		const unknown = await runCommand(['--unknown']);
		expect(unknown.error).toBeInstanceOf(CommanderError);
		expect((unknown.error as CommanderError).exitCode).toBe(1);
		expect(unknown.stderr).toContain("unknown option '--unknown'");

		const positional = await runCommand(['ADM-001']);
		expect(positional.error).toBeInstanceOf(CommanderError);
		expect((positional.error as CommanderError).exitCode).toBe(1);
	});

	it('rejects missing option values', async () => {
		const { error, stderr } = await runCommand(['--email']);

		expect(error).toBeInstanceOf(CommanderError);
		expect((error as CommanderError).exitCode).toBe(1);
		expect(stderr).toContain("option '--email <email>' argument missing");
	});

	it('rejects password flags with explicit security guidance', async () => {
		for (const argv of [['--password'], ['--password=secret'], ['--password', 'secret']]) {
			const { input, error } = await runCommand(argv);

			expect(input).toBeUndefined();
			expect(error).toBeInstanceOf(CreateAdminError);
			expect((error as CreateAdminError).message).toBe(
				'Passwords are not accepted as command-line options',
			);
		}
	});

	it('rejects invalid boolean values in ADMIN_DRY_RUN', async () => {
		const { error } = await runCommand([], { ADMIN_DRY_RUN: 'maybe' });

		expect(error).toBeInstanceOf(CreateAdminError);
		expect((error as CreateAdminError).message).toBe('Invalid ADMIN_DRY_RUN value');
	});
});
