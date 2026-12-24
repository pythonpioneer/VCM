import { describe, expect, it } from 'vitest';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import { createFakeDatabaseService } from '../../../__tests__/helpers/database.ts';

const { default: buildApp } = await import('#/app.ts');

const JSON_CONTENT_TYPE = /^application\/json/;

function toRecord(value: unknown): Record<string, unknown> {
	if (typeof value !== 'object' || value === null) {
		throw new Error('Expected an object response body');
	}

	const record: Record<string, unknown> = {};
	for (const [key, nestedValue] of Object.entries(value)) {
		record[key] = nestedValue;
	}
	return record;
}

describe('health routes', () => {
	it('should return liveness status without checking database', async () => {
		const database = createFakeDatabaseService();
		const app = await buildApp({ database });

		try {
			const response = await app.inject({ method: 'GET', url: '/live' });

			expect(response.statusCode).toBe(200);
			expect(String(response.headers['content-type'])).toMatch(JSON_CONTENT_TYPE);
			expect(response.json()).toEqual({ status: 'up' });
			expect(database.checkHealthCalls).toBe(0);
		} finally {
			await app.close();
		}
	});

	// we might change this in future when all these routes get separated
	it('should return readiness-style status for health, ready, and startup probes', async () => {
		const database = createFakeDatabaseService({ status: ServiceStatus.UP });
		const app = await buildApp({ database });

		try {
			const probes = ['/health', '/ready', '/startup'];
			const responses = await Promise.all(
				probes.map(async (url) => ({
					url,
					response: await app.inject({ method: 'GET', url }),
				})),
			);

			for (const { url, response } of responses) {
				const body = toRecord(response.json());
				const services = toRecord(body.services);
				const postgres = toRecord(services.postgres);

				expect(response.statusCode, url).toBe(200);
				expect(String(response.headers['content-type']), url).toMatch(JSON_CONTENT_TYPE);
				expect(body.status, url).toBe('up');
				expect(body.uptime, url).toBeTypeOf('number');
				expect(body.timestamp, url).toBeTypeOf('number');
				expect(postgres.status, url).toBe('up');
			}

			expect(database.checkHealthCalls).toBe(probes.length);
		} finally {
			await app.close();
		}
	});

	it('should return service unavailable when postgres is unreachable', async () => {
		const database = createFakeDatabaseService({ status: ServiceStatus.DOWN });
		const app = await buildApp({ database });

		try {
			const probes = ['/health', '/ready', '/startup'];
			const responses = await Promise.all(
				probes.map(async (url) => ({
					url,
					response: await app.inject({ method: 'GET', url }),
				})),
			);

			for (const { url, response } of responses) {
				const body = toRecord(response.json());
				const services = toRecord(body.services);
				const postgres = toRecord(services.postgres);

				expect(response.statusCode, url).toBe(503);
				expect(String(response.headers['content-type']), url).toMatch(JSON_CONTENT_TYPE);
				expect(body.status, url).toBe('down');
				expect(body.uptime, url).toBeTypeOf('number');
				expect(body.timestamp, url).toBeTypeOf('number');
				expect(postgres.status, url).toBe('down');
			}

			expect(database.checkHealthCalls).toBe(probes.length);
		} finally {
			await app.close();
		}
	});

	it.skip('should return service unavailable when database health check hangs', {
		timeout: 200,
	}, async () => {
		const database = createFakeDatabaseService({
			onCheckHealth: () =>
				new Promise(() => {
					// Simulate a dependency probe that never resolves.
				}),
		});
		const app = await buildApp({ database });

		try {
			const response = await app.inject({ method: 'GET', url: '/ready' });

			expect(response.statusCode).toBe(503);
			expect(response.json()).toMatchObject({
				status: 'down',
				services: { postgres: { status: 'down' } },
			});
		} finally {
			await app.close();
		}
	});
});
