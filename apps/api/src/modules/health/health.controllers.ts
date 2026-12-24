import type { FastifyReply, FastifyRequest } from 'fastify';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';

export interface ReadinessReport {
	status: ServiceStatus;
	uptime: number;
	timestamp: number;
	services: {
		postgres: {
			status: ServiceStatus;
		};
	};
}

export default function liveHealthCheck() {
	return { status: ServiceStatus.UP };
}

// Shared by the readiness-style probes (/health, /ready, /startup). The process
// can be live before Postgres is reachable, so dependency checks stay out of /live.
export async function getReadinessReport(database: DatabaseService): Promise<ReadinessReport> {
	const postgres = await database.checkHealth();

	return {
		status: postgres.status === ServiceStatus.UP ? ServiceStatus.UP : ServiceStatus.DOWN,
		uptime: process.uptime(),
		timestamp: Date.now(),
		services: {
			postgres,
		},
	};
}

export async function readinessHealthCheck(request: FastifyRequest, reply: FastifyReply) {
	const report = await getReadinessReport(request.server.database);
	return reply
		.code(report.status === ServiceStatus.UP ? StatusCode.OK : StatusCode.SERVICE_UNAVAILABLE)
		.send(report);
}
