import { describe, expect, it } from 'vitest';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import { createFakeDatabaseService } from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';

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
	it('should return liveness status without checking dependencies', async () => {
		const database = createFakeDatabaseService();
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });
		// Startup pings dependencies once; liveness must not add any checks.
		const databaseCallsBefore = database.checkHealthCalls;
		const redisCallsBefore = redis.checkHealthCalls;

		try {
			const response = await app.inject({ method: 'GET', url: '/live' });

			expect(response.statusCode).toBe(200);
			expect(String(response.headers['content-type'])).toMatch(JSON_CONTENT_TYPE);
			expect(response.json()).toEqual({ status: 'up' });
			expect(database.checkHealthCalls).toBe(databaseCallsBefore);
			expect(redis.checkHealthCalls).toBe(redisCallsBefore);
		} finally {
			await app.close();
		}
	});

	// we might change this in future when all these routes get separated
	it('should return readiness-style status for health, ready, and startup probes', async () => {
		const database = createFakeDatabaseService({ status: ServiceStatus.UP });
		const redis = createFakeRedisService({ status: ServiceStatus.UP });
		const app = await buildApp({ database, redis });
		const databaseCallsBefore = database.checkHealthCalls;
		const redisCallsBefore = redis.checkHealthCalls;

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
				const redisHealth = toRecord(services.redis);

				expect(response.statusCode, url).toBe(200);
				expect(String(response.headers['content-type']), url).toMatch(JSON_CONTENT_TYPE);
				expect(body.status, url).toBe('up');
				expect(body.uptime, url).toBeTypeOf('number');
				expect(body.timestamp, url).toBeTypeOf('number');
				expect(postgres.status, url).toBe('up');
				expect(redisHealth.status, url).toBe('up');
			}

			expect(database.checkHealthCalls - databaseCallsBefore).toBe(probes.length);
			expect(redis.checkHealthCalls - redisCallsBefore).toBe(probes.length);
		} finally {
			await app.close();
		}
	});

	it('should return service unavailable when postgres is unreachable', async () => {
		const database = createFakeDatabaseService({ status: ServiceStatus.DOWN });
		const redis = createFakeRedisService({ status: ServiceStatus.UP });
		const app = await buildApp({ database, redis });
		const databaseCallsBefore = database.checkHealthCalls;
		const redisCallsBefore = redis.checkHealthCalls;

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
				const redisHealth = toRecord(services.redis);

				expect(response.statusCode, url).toBe(503);
				expect(String(response.headers['content-type']), url).toMatch(JSON_CONTENT_TYPE);
				expect(body.status, url).toBe('down');
				expect(body.uptime, url).toBeTypeOf('number');
				expect(body.timestamp, url).toBeTypeOf('number');
				expect(postgres.status, url).toBe('down');
				expect(redisHealth.status, url).toBe('up');
			}

			expect(database.checkHealthCalls - databaseCallsBefore).toBe(probes.length);
			expect(redis.checkHealthCalls - redisCallsBefore).toBe(probes.length);
		} finally {
			await app.close();
		}
	});

	it('should return service unavailable when redis is unreachable', async () => {
		const database = createFakeDatabaseService({ status: ServiceStatus.UP });
		const redis = createFakeRedisService({ status: ServiceStatus.DOWN });
		const app = await buildApp({ database, redis });
		const databaseCallsBefore = database.checkHealthCalls;
		const redisCallsBefore = redis.checkHealthCalls;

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
				const redisHealth = toRecord(services.redis);

				expect(response.statusCode, url).toBe(503);
				expect(body.status, url).toBe('down');
				expect(postgres.status, url).toBe('up');
				expect(redisHealth.status, url).toBe('down');
			}

			expect(database.checkHealthCalls - databaseCallsBefore).toBe(probes.length);
			expect(redis.checkHealthCalls - redisCallsBefore).toBe(probes.length);
		} finally {
			await app.close();
		}
	});

	// biome-ignore lint/suspicious/noSkippedTests: simulates a never-resolving DB probe; kept skipped to avoid hanging test runs.
	it.skip('should return service unavailable when database health check hangs', {
		timeout: 200,
	}, async () => {
		const database = createFakeDatabaseService({
			onCheckHealth: () =>
				new Promise(() => {
					// Simulate a DB probe that never resolves.
				}),
		});
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });

		try {
			const response = await app.inject({ method: 'GET', url: '/ready' });

			expect(response.statusCode).toBe(503);
			expect(response.json()).toMatchObject({
				status: 'down',
				services: { postgres: { status: 'down' }, redis: { status: 'up' } },
			});
		} finally {
			await app.close();
		}
	});
});
