import pino from 'pino';
import { describe, expect, it } from 'vitest';
import { createFakeDatabaseService } from '../../../__tests__/helpers/database.ts';

const { default: buildApp } = await import('#/app.ts');

// biome-ignore lint/security/noSecrets: fictional phone number for route tests.
const TEST_PHONE = '+919876543210';

describe('auth routes', () => {
	it('logs login input and redacts the password', async () => {
		const logLines: string[] = [];
		const logger = pino(
			{ level: 'info' },
			{
				write(chunk: string) {
					logLines.push(chunk);
				},
			},
		);
		const app = await buildApp({
			loggerInstance: logger,
			database: createFakeDatabaseService(),
		});

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/login',
				payload: {
					email: 'admin@vcm.test',
					phone: TEST_PHONE,
					password: 'super-secret-password',
				},
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ received: true });

			const loginLog = logLines.find((line) => line.includes('Login input received'));
			expect(loginLog).toContain('"email":"admin@vcm.test"');
			expect(loginLog).toContain(`"phone":"${TEST_PHONE}"`);
			expect(loginLog).toContain('"passwordProvided":true');
			expect(logLines.join('')).not.toContain('super-secret-password');
			expect(logLines.join('')).not.toContain('"password"');
		} finally {
			await app.close();
		}
	});

	it('rejects invalid login fields with 400', async () => {
		const app = await buildApp({ database: createFakeDatabaseService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/login',
				payload: {
					email: 'not-an-email',
					password: 'short',
				},
			});

			expect(response.statusCode).toBe(400);
		} finally {
			await app.close();
		}
	});

	it('returns not found for the removed register route', async () => {
		const app = await buildApp({ database: createFakeDatabaseService() });

		try {
			const response = await app.inject({ method: 'POST', url: '/register' });

			expect(response.statusCode).toBe(404);
		} finally {
			await app.close();
		}
	});
});
