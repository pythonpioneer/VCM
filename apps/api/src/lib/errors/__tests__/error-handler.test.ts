import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';

const { default: buildApp } = await import('#/app.ts');

describe('error handler', () => {
	it('should preserve status code and message for client errors', async () => {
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

		app.get('/bad', async () => {
			throw Object.assign(new Error('bad input'), { statusCode: 400 });
		});

		try {
			const response = await app.inject({ method: 'GET', url: '/bad' });

			expect(response.statusCode).toBe(400);
			expect(response.json()).toMatchObject({
				statusCode: 400,
				error: 'Request Error',
				message: 'bad input',
			});
		} finally {
			await app.close();
		}
	});
});
