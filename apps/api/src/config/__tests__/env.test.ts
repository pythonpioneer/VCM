import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#/lib/errors/fatal.ts', () => ({ default: vi.fn() }));

describe('env config', () => {
	const originalNodeEnv = process.env.NODE_ENV;

	beforeEach(() => {
		vi.resetModules();
		vi.clearAllMocks();
		vi.doUnmock('@sinclair/typebox/value');
	});

	afterEach(() => {
		if (originalNodeEnv === undefined) {
			delete process.env.NODE_ENV;
		} else {
			process.env.NODE_ENV = originalNodeEnv;
		}
	});

	it('should terminate via fatal when environment configuration is invalid', async () => {
		process.env.NODE_ENV = 'not-a-real-env';

		const { default: fatal } = await import('#/lib/errors/fatal.ts');
		await import('#/config/env.ts');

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
		await import('#/config/env.ts');

		const mockedFatal = vi.mocked(fatal);
		expect(mockedFatal).toHaveBeenCalledTimes(1);
		expect(mockedFatal).toHaveBeenCalledWith('Invalid environment configuration', [
			'/: Expected object',
		]);
	});
});
