import type { FastifyInstance } from 'fastify';
import liveHealthCheck, { readinessHealthCheck } from './health.controllers.ts';
import { healthOptions, liveHealthOptions } from './health.options.ts';

export default function healthRoutes(app: FastifyInstance) {
	app.get('/live', { schema: liveHealthOptions }, liveHealthCheck);

	app.get('/health', { schema: healthOptions }, readinessHealthCheck);
	app.get('/ready', { schema: healthOptions }, readinessHealthCheck);
	app.get('/startup', { schema: healthOptions }, readinessHealthCheck);
}
