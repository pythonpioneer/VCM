import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';
import redisPlugin from '../redis.plugin.ts';

describe('redisPlugin', () => {
	it('decorates fastify with the provided redis service', async () => {
		const app = Fastify();
		const redis = createFakeRedisService({ status: ServiceStatus.UP });

		await app.register(redisPlugin, { redis });

		expect(app.redis).toBe(redis);
		await app.close();
	});

	it('uses createRedis factory when redis is not provided', async () => {
		const app = Fastify();
		const redis = createFakeRedisService({ status: ServiceStatus.UP });

		await app.register(redisPlugin, { createRedis: () => redis });

		expect(app.redis).toBe(redis);
		await app.close();
	});

	it('closes redis service on app close', async () => {
		const app = Fastify();
		const redis = createFakeRedisService({ status: ServiceStatus.UP });

		await app.register(redisPlugin, { redis });
		await app.close();

		expect(redis.closeCalls).toBe(1);
	});

	it('logs a successful connection at startup', async () => {
		const app = Fastify();
		const redis = createFakeRedisService({ status: ServiceStatus.UP });
		const infoSpy = vi.spyOn(app.log, 'info');

		await app.register(redisPlugin, { redis });

		expect(redis.checkHealthCalls).toBe(1);
		expect(infoSpy).toHaveBeenCalledWith('Redis connected');
		await app.close();
	});

	it('logs a failed connection at startup without aborting', async () => {
		const app = Fastify();
		const redis = createFakeRedisService({ status: ServiceStatus.DOWN });
		const errorSpy = vi.spyOn(app.log, 'error');

		await app.register(redisPlugin, { redis });

		expect(redis.checkHealthCalls).toBe(1);
		expect(errorSpy).toHaveBeenCalledWith(
			{ status: ServiceStatus.DOWN },
			'Redis connection failed',
		);
		expect(app.redis).toBe(redis);
		await app.close();
	});

	it('logs a thrown health check failure without aborting', async () => {
		const app = Fastify();
		const redis = createFakeRedisService({
			onCheckHealth: () => {
				throw new Error('connection refused');
			},
		});
		const errorSpy = vi.spyOn(app.log, 'error');

		await app.register(redisPlugin, { redis });

		expect(errorSpy).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Redis connection failed',
		);
		expect(app.redis).toBe(redis);
		await app.close();
	});

	it('throws when no redis option is provided', async () => {
		const app = Fastify();

		await expect(app.register(redisPlugin, {})).rejects.toThrow(
			'Redis plugin requires `redis` or `createRedis` option',
		);
		await app.close();
	});
});
