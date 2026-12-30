import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#/lib/errors/fatal.ts', () => ({ default: vi.fn() }));

function restoreEnv(name: string, value: string | undefined): void {
	if (value === undefined) {
		delete process.env[name];
		return;
	}
	process.env[name] = value;
}

describe('env config', () => {
	const originalNodeEnv = process.env.NODE_ENV;
	const originalSeedDummyEmployees = process.env.SEED_DUMMY_EMPLOYEES;
	const originalSeedEmployeePassword = process.env.SEED_EMPLOYEE_PASSWORD;
	const originalJwtAccessSecret = process.env.JWT_ACCESS_SECRET;
	const originalRedisUrl = process.env.REDIS_URL;
	const originalCookieSecure = process.env.COOKIE_SECURE;

	beforeEach(() => {
		vi.resetModules();
		vi.clearAllMocks();
		vi.doUnmock('@sinclair/typebox/value');
		delete process.env.SEED_DUMMY_EMPLOYEES;
		delete process.env.SEED_EMPLOYEE_PASSWORD;
		delete process.env.COOKIE_SECURE;
	});

	afterEach(() => {
		restoreEnv('NODE_ENV', originalNodeEnv);
		restoreEnv('SEED_DUMMY_EMPLOYEES', originalSeedDummyEmployees);
		restoreEnv('SEED_EMPLOYEE_PASSWORD', originalSeedEmployeePassword);
		restoreEnv('JWT_ACCESS_SECRET', originalJwtAccessSecret);
		restoreEnv('REDIS_URL', originalRedisUrl);
		restoreEnv('COOKIE_SECURE', originalCookieSecure);
	});

	it('should terminate via fatal when environment configuration is invalid', async () => {
		process.env.NODE_ENV = 'not-a-real-env';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);

		const [message, details] = mockedFatal.mock.calls[0] ?? [];
		expect(message).toBe('Invalid environment configuration');
		expect(details?.some((detail) => detail.includes('NODE_ENV'))).toBe(true);
	});

	it('should use root path when a validation error has no path', async () => {
		process.env.NODE_ENV = 'development';

		vi.doMock('@sinclair/typebox/value', async () => {
			const actual =
				await vi.importActual<typeof import('@sinclair/typebox/value')>(
					'@sinclair/typebox/value',
				);

			return {
				...actual,
				Value: {
					...actual.Value,
					Check: () => false,
					Errors: function* () {
						yield { path: '', message: 'Expected object' };
					},
				},
			};
		});

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);
		expect(mockedFatal).toHaveBeenCalledWith('Invalid environment configuration', [
			'/: Expected object',
		]);
	});

	it('defaults dummy seeding to off', async () => {
		process.env.NODE_ENV = 'development';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		const { env } = await import('#/config/env/env.ts');

		expect(env.SEED_DUMMY_EMPLOYEES).toBe(false);
		expect(env.SEED_EMPLOYEE_PASSWORD).toBeUndefined();
		expect(fatal).not.toHaveBeenCalled();
	});

	it('accepts dummy seeding in development with a valid password', async () => {
		process.env.NODE_ENV = 'development';
		process.env.SEED_DUMMY_EMPLOYEES = 'true';
		process.env.SEED_EMPLOYEE_PASSWORD = 'dev-only-password-123';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		const { env } = await import('#/config/env/env.ts');

		expect(env.SEED_DUMMY_EMPLOYEES).toBe(true);
		expect(env.SEED_EMPLOYEE_PASSWORD).toBe('dev-only-password-123');
		expect(fatal).not.toHaveBeenCalled();
	});

	it.each(['production', 'test', 'stage'] as const)(
		'rejects dummy seeding when NODE_ENV is %s',
		async (nodeEnv) => {
			process.env.NODE_ENV = nodeEnv;
			process.env.SEED_DUMMY_EMPLOYEES = 'true';
			process.env.SEED_EMPLOYEE_PASSWORD = 'dev-only-password-123';

			const { default: fatal } = await import('#/lib/errors/fatal.ts');
			await import('#/config/env/env.ts');

			const mockedFatal = vi.mocked(fatal);
			expect(mockedFatal).toHaveBeenCalledTimes(1);
			const [message, details] = mockedFatal.mock.calls[0] ?? [];
			expect(message).toBe('Invalid environment configuration');
			expect(details?.some((detail) => detail.includes('SEED_DUMMY_EMPLOYEES'))).toBe(true);
		},
	);

	it('defaults COOKIE_SECURE to true when unset', async () => {
		process.env.NODE_ENV = 'development';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		const { env } = await import('#/config/env/env.ts');

		expect(env.COOKIE_SECURE).toBe(true);
		expect(fatal).not.toHaveBeenCalled();
	});

	it.each([
		['true', true],
		['false', false],
	] as const)('parses COOKIE_SECURE=%s into %s', async (raw, expected) => {
		process.env.NODE_ENV = 'production';
		process.env.COOKIE_SECURE = raw;

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		const { env } = await import('#/config/env/env.ts');

		expect(env.COOKIE_SECURE).toBe(expected);
		expect(fatal).not.toHaveBeenCalled();
	});

	it('requires SEED_EMPLOYEE_PASSWORD when dummy seeding is enabled', async () => {
		process.env.NODE_ENV = 'development';
		process.env.SEED_DUMMY_EMPLOYEES = 'true';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);
		const [message, details] = mockedFatal.mock.calls[0] ?? [];
		expect(message).toBe('Invalid environment configuration');
		expect(details?.some((detail) => detail.includes('SEED_EMPLOYEE_PASSWORD'))).toBe(true);
	});

	it('rejects a seed password shorter than 8 characters', async () => {
		process.env.NODE_ENV = 'development';
		process.env.SEED_DUMMY_EMPLOYEES = 'true';
		process.env.SEED_EMPLOYEE_PASSWORD = 'short';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);
		const [message, details] = mockedFatal.mock.calls[0] ?? [];
		expect(message).toBe('Invalid environment configuration');
		expect(details?.some((detail) => detail.includes('SEED_EMPLOYEE_PASSWORD'))).toBe(true);
	});

	it('rejects a missing JWT access secret', async () => {
		process.env.NODE_ENV = 'development';
		delete process.env.JWT_ACCESS_SECRET;

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);
		const [message, details] = mockedFatal.mock.calls[0] ?? [];
		expect(message).toBe('Invalid environment configuration');
		expect(details?.some((detail) => detail.includes('JWT_ACCESS_SECRET'))).toBe(true);
		restoreEnv('JWT_ACCESS_SECRET', originalJwtAccessSecret);
	});

	it('rejects a missing REDIS_URL', async () => {
		process.env.NODE_ENV = 'development';
		delete process.env.REDIS_URL;

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);
		const [message, details] = mockedFatal.mock.calls[0] ?? [];
		expect(message).toBe('Invalid environment configuration');
		expect(details?.some((detail) => detail.includes('REDIS_URL'))).toBe(true);
	});

	it('rejects a too-short JWT access secret', async () => {
		process.env.NODE_ENV = 'development';
		process.env.JWT_ACCESS_SECRET = 'too-short';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);
		const [message, details] = mockedFatal.mock.calls[0] ?? [];
		expect(message).toBe('Invalid environment configuration');
		expect(details?.some((detail) => detail.includes('JWT_ACCESS_SECRET'))).toBe(true);
		restoreEnv('JWT_ACCESS_SECRET', originalJwtAccessSecret);
	});
});
