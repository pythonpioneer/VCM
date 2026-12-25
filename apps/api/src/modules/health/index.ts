import type { FastifyPluginAsync } from 'fastify';
import healthRoutes from './health.routes.ts';

const healthModule: FastifyPluginAsync = async (app) => {
	await app.register(healthRoutes);
};

export default healthModule;
