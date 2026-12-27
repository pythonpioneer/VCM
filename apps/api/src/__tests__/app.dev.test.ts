import { describe, expect, it, vi } from 'vitest';
import { createFakeRedisService } from './helpers/redis.ts';

vi.mock('#/lib/logger/logger.ts', async () => {
	const { default: pino } = await import('pino');
	return {
		default: pino({ level: 'silent' }),
		loggerOptions: {},
	};
});

process.env.NODE_ENV = 'development';

const { default: buildApp } = await import('#/app.ts');

describe('app in development', () => {
	it('should expose API documentation routes', async () => {
		const app = await buildApp({ redis: createFakeRedisService() });

		try {
			const swagger = await app.inject({ method: 'GET', url: '/swagger/json' });
			expect(swagger.statusCode).toBe(200);

			const docs = await app.inject({ method: 'GET', url: '/docs' });
			expect([200, 301]).toContain(docs.statusCode);
		} finally {
			await app.close();
		}
	});

	it('documents the refresh token cookie and optional JSON body on auth routes', async () => {
		const app = await buildApp({ redis: createFakeRedisService() });

		try {
			const swagger = await app.inject({ method: 'GET', url: '/swagger/json' });
			const document = swagger.json<{
				paths: Record<
					string,
					{
						post?: {
							requestBody?: { required?: boolean };
							parameters?: Array<{ in?: string; name?: string; required?: boolean }>;
						};
					}
				>;
			}>();

			for (const path of ['/auth/refresh', '/auth/logout']) {
				const operation = document.paths[path]?.post;
				expect(operation?.requestBody?.required).toBe(false);
				expect(operation?.parameters).toEqual(
					expect.arrayContaining([
						expect.objectContaining({
							in: 'cookie',
							name: 'vcm_refresh_token',
							required: false,
						}),
					]),
				);
			}
		} finally {
			await app.close();
		}
	});
});
