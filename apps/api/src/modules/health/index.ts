import type { FastifyInstance } from 'fastify';
import healthRoutes from './health.routes.ts';

export default async function healthModule(app: FastifyInstance) {
	await app.register(healthRoutes);
}
