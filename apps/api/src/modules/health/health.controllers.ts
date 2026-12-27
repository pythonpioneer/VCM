import type { FastifyReply, FastifyRequest } from 'fastify';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import type { RedisService } from '#/lib/redis/redis.ts';

export interface ReadinessReport {
	status: ServiceStatus;
	uptime: number;
	timestamp: number;
	services: {
		postgres: {
			status: ServiceStatus;
		};
		redis: {
			status: ServiceStatus;
		};
	};
}

export default function liveHealthCheck() {
	return { status: ServiceStatus.UP };
}

// Shared by the readiness-style probes (/health, /ready, /startup). The process
// can be live before Postgres is reachable, so dependency checks stay out of /live.
export async function getReadinessReport(
	database: DatabaseService,
	redis: RedisService,
): Promise<ReadinessReport> {
	const [postgres, redisHealth] = await Promise.all([
		database.checkHealth(),
		redis.checkHealth(),
	]);
	const allUp = postgres.status === ServiceStatus.UP && redisHealth.status === ServiceStatus.UP;

	return {
		status: allUp ? ServiceStatus.UP : ServiceStatus.DOWN,
		uptime: process.uptime(),
		timestamp: Date.now(),
		services: {
			postgres,
			redis: redisHealth,
		},
	};
}

export async function readinessHealthCheck(request: FastifyRequest, reply: FastifyReply) {
	const report = await getReadinessReport(request.server.database, request.server.redis);
	return reply
		.code(report.status === ServiceStatus.UP ? StatusCode.OK : StatusCode.SERVICE_UNAVAILABLE)
		.send(report);
}
