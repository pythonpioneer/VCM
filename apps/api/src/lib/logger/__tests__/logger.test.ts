import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';

const { default: buildApp } = await import('#/app.ts');
const { flushAppLogs, flushLogger } = await import('#/lib/logger/flush.ts');
const { loggerOptions, runWithLogContext } = await import('#/lib/logger/logger.ts');

const UUID_PATTERN = /^[0-9a-f-]{36}$/;

interface FlushableDestinationStream {
	write(message: string): void;
	flush(callback: (error?: Error) => void): void;
}

function toRecord(value: unknown): Record<string, unknown> {
	if (typeof value !== 'object' || value === null) {
		throw new Error('Expected an object');
	}

	const record: Record<string, unknown> = {};
	for (const [key, nestedValue] of Object.entries(value)) {
		record[key] = nestedValue;
	}
	return record;
}

function parseLogLine(line: string): Record<string, unknown> {
	const parsed: unknown = JSON.parse(line);
	return toRecord(parsed);
}

describe('bootstrap logger', () => {
	it('should emit fatal logs with unknown env fallback', async () => {
		const bootstrapPath = new URL('../bootstrap.ts', import.meta.url).href;
		const script = `import logger, { flushBootstrapLogs } from ${JSON.stringify(bootstrapPath)}; logger.fatal({ details: ['detail'] }, 'boom'); flushBootstrapLogs();`;
		const childEnv = { ...process.env };
		childEnv.NODE_ENV = undefined;
		childEnv.LOG_LEVEL = 'silent';

		const result = await new Promise<{ code: number | null; stderr: string }>(
			(resolve, reject) => {
				const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
					cwd: fileURLToPath(new URL('../../../../', import.meta.url)),
					env: childEnv,
				});
				let stderr = '';

				child.stderr.setEncoding('utf8');
				child.stderr.on('data', (chunk) => {
					stderr += chunk;
				});
				child.on('error', reject);
				child.on('close', (code) => {
					resolve({ code, stderr });
				});
			},
		);

		expect(result.code).toBe(0);

		const entry = parseLogLine(result.stderr.trim());
		expect(entry.level).toBe(60);
		expect(entry.msg).toBe('boom');
		expect(entry.env).toBe('unknown');
		expect(entry.details).toEqual(['detail']);
		expect(entry.time).toBeTypeOf('number');
		expect(entry.timestamp).toBeUndefined();
	});
});

describe('logger', () => {
	it('should redact common secret fields', () => {
		const lines: string[] = [];
		const logger = pino(
			{ ...loggerOptions, level: 'info' },
			{
				write(message) {
					lines.push(message);
				},
			},
		);

		logger.info(
			{
				apiKey: 'alpha',
				API_KEY: 'beta',
				nested: { token: 'gamma' },
				authorization: 'Bearer delta',
			},
			'redact',
		);

		const entry = parseLogLine(lines[0] ?? '{}');
		expect(entry.apiKey).toBe('[REDACTED]');
		expect(entry.API_KEY).toBe('[REDACTED]');
		expect(entry.authorization).toBe('[REDACTED]');

		const nested = toRecord(entry.nested);
		expect(nested.token).toBe('[REDACTED]');
	});

	it('should generate and log request IDs', async () => {
		const lines: string[] = [];
		const logger = pino(
			{ level: 'info' },
			{
				write(message) {
					lines.push(message);
				},
			},
		);
		const app = await buildApp({ loggerInstance: logger, redis: createFakeRedisService() });

		app.get('/context', async () => ({ ok: true }));

		try {
			const response = await app.inject({ method: 'GET', url: '/context' });
			const entries = lines.map(parseLogLine);
			const reqId = entries.find((entry) => typeof entry.reqId === 'string')?.reqId;

			expect(response.statusCode).toBe(200);
			expect(response.headers['x-request-id']).toBeUndefined();
			expect(reqId).toBeTypeOf('string');
			expect(String(reqId)).toMatch(UUID_PATTERN);
		} finally {
			await app.close();
		}
	});

	it('should return safe server error responses', async () => {
		const app = await buildApp({
			loggerInstance: pino(
				{ level: 'silent' },
				{
					write() {
						return;
					},
				},
			),
			redis: createFakeRedisService(),
		});

		app.get('/boom', async () => {
			throw new Error('secret-db-url');
		});

		try {
			const response = await app.inject({ method: 'GET', url: '/boom' });
			const body = toRecord(response.json());

			expect(response.statusCode).toBe(500);
			expect(body.message).toBe('Internal Server Error');
			expect(response.body).not.toContain('secret-db-url');
		} finally {
			await app.close();
		}
	});

	it('should scope log context and serialize request/response metadata', () => {
		const lines: string[] = [];
		const logger = pino(
			{ ...loggerOptions, level: 'info' },
			{
				write(message) {
					lines.push(message);
				},
			},
		);

		runWithLogContext({ reqId: 'req-123' }, () => {
			logger.info(
				{
					req: {
						method: 'GET',
						url: '/context',
						host: 'localhost',
						ip: '127.0.0.1',
						socket: { remotePort: 5432 },
						routeOptions: { url: '/context' },
					},
					res: { statusCode: 200 },
				},
				'serialized',
			);
		});

		const entry = parseLogLine(lines[0] ?? '{}');
		expect(entry.reqId).toBe('req-123');

		const req = toRecord(entry.req);
		expect(req.method).toBe('GET');
		expect(req.remotePort).toBe(5432);

		const res = toRecord(entry.res);
		expect(res.statusCode).toBe(200);
	});
});

describe('logger flushing', () => {
	it('should wait for the destination flush callback', async () => {
		let flushed = false;
		const stream: FlushableDestinationStream = {
			write() {
				return;
			},
			flush(callback) {
				flushed = true;
				callback();
			},
		};
		const logger = pino({}, stream);

		logger.info('flush me');
		await flushLogger(logger);

		expect(flushed).toBe(true);
	});

	it('should reject loggers that cannot flush', async () => {
		await expect(flushLogger({})).rejects.toThrow('Logger does not support flushing');
	});

	it('should reject when the destination flush fails', async () => {
		const stream = {
			write() {
				return;
			},
			flush(callback: (error?: Error) => void) {
				callback(new Error('flush-failed'));
			},
		};
		const logger = pino({}, stream);

		await expect(flushLogger(logger)).rejects.toThrow('flush-failed');
	});

	it('should flush the app logger and bootstrap logs', async () => {
		let flushed = false;
		const stream: FlushableDestinationStream = {
			write() {
				return;
			},
			flush(callback) {
				flushed = true;
				callback();
			},
		};
		const logger = pino({ level: 'silent' }, stream);
		const app = await buildApp({ loggerInstance: logger, redis: createFakeRedisService() });

		try {
			await flushAppLogs(app);
			expect(flushed).toBe(true);
		} finally {
			await app.close();
		}
	});
});
