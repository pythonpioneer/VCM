import type { FastifyInstance } from 'fastify';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import type { RedisService } from '#/lib/redis/redis.ts';

declare module 'fastify' {
	interface FastifyInstance {
		redis: RedisService;
	}
}

export interface RedisPluginOptions {
	redis?: RedisService;
	createRedis?: () => RedisService | Promise<RedisService>;
}

async function redisPlugin(app: FastifyInstance, options: RedisPluginOptions): Promise<void> {
	const redis = options.redis ?? (await options.createRedis?.());
	if (!redis) {
		throw new Error('Redis plugin requires `redis` or `createRedis` option');
	}

	app.decorate('redis', redis);
	app.addHook('onClose', async () => {
		await redis.close();
	});

	// Ping once during boot for an explicit connectivity log. Failures do not
	// abort startup so readiness probes can report Redis as unavailable.
	try {
		const health = await redis.checkHealth();
		if (health.status === ServiceStatus.UP) {
			app.log.info('Redis connected');
		} else {
			app.log.error({ status: health.status }, 'Redis connection failed');
		}
	} catch (error) {
		app.log.error({ err: error }, 'Redis connection failed');
	}
}

// Expose decorator to sibling routes when registered with app.register().
export default Object.assign(redisPlugin, {
	[Symbol.for('skip-override')]: true,
});
