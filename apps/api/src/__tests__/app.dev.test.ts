import { describe, expect, it, vi } from 'vitest';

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
		const app = await buildApp();

		try {
			const swagger = await app.inject({ method: 'GET', url: '/swagger/json' });
			expect(swagger.statusCode).toBe(200);

			const docs = await app.inject({ method: 'GET', url: '/docs' });
			expect([200, 301]).toContain(docs.statusCode);
		} finally {
			await app.close();
		}
	});
});
