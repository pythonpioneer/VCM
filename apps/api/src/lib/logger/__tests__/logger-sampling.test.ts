import pino from 'pino';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const baseEnv = {
	NODE_ENV: 'production',
	SERVICE_NAME: 'vcm-api',
	SERVICE_VERSION: '1.0.0',
	LOG_LEVEL: 'debug',
};

async function loadLoggerOptions(overrides: Record<string, unknown>) {
	vi.doMock('#/config/env/env.ts', () => ({
		env: {
			...baseEnv,
			...overrides,
		},
	}));

	return import('#/lib/logger/logger.ts');
}

describe('logger sampling', () => {
	beforeEach(() => {
		vi.resetModules();
		vi.doUnmock('pino');
		vi.doUnmock('#/config/env/env.ts');
	});

	it('should drop low-level logs when the sample rate is zero', async () => {
		const { loggerOptions } = await loadLoggerOptions({
			LOG_SAMPLE_RATE: 0,
			LOG_LEVEL: 'info',
		});
		const lines: string[] = [];
		const logger = pino(
			{ ...loggerOptions, level: 'debug' },
			{
				write(message) {
					lines.push(message);
				},
			},
		);

		logger.debug('dropped');
		logger.info('kept');

		expect(lines).toHaveLength(1);
		expect(lines[0]).toContain('"msg":"kept"');
		expect(lines[0]).not.toContain('dropped');
	});

	it('should keep low-level logs when the sample rate is undefined', async () => {
		const { loggerOptions } = await loadLoggerOptions({ LOG_SAMPLE_RATE: undefined });
		const lines: string[] = [];
		const logger = pino(
			{ ...loggerOptions, level: 'debug' },
			{
				write(message) {
					lines.push(message);
				},
			},
		);

		logger.debug('kept');

		expect(lines).toHaveLength(1);
		expect(lines[0]).toContain('"msg":"kept"');
	});

	it('should keep low-level logs when the sample rate is invalid', async () => {
		const { loggerOptions } = await loadLoggerOptions({ LOG_SAMPLE_RATE: 2 });
		const lines: string[] = [];
		const logger = pino(
			{ ...loggerOptions, level: 'debug' },
			{
				write(message) {
					lines.push(message);
				},
			},
		);

		logger.debug('kept');

		expect(lines).toHaveLength(1);
		expect(lines[0]).toContain('"msg":"kept"');
	});

	it('should configure pino-pretty transport in development', async () => {
		vi.doMock('pino', () => {
			const pinoMock = Object.assign(
				vi.fn(() => ({ info: vi.fn() })),
				{
					stdTimeFunctions: { epochTime: vi.fn() },
					stdSerializers: { err: vi.fn() },
				},
			);

			return { default: pinoMock };
		});
		vi.doMock('#/config/env/env.ts', () => ({
			env: {
				...baseEnv,
				NODE_ENV: 'development',
				LOG_SAMPLE_RATE: 1,
			},
		}));

		const { loggerOptions } = await import('#/lib/logger/logger.ts');

		expect(loggerOptions.transport).toEqual({
			target: 'pino-pretty',
			options: {
				colorize: true,
				translateTime: 'SYS:standard',
				ignore: 'pid,hostname',
			},
		});
	});
});
