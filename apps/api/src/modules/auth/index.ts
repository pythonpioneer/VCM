import type { FastifyPluginAsync } from 'fastify';
import authRoutes from './auth.routes.ts';

const authModule: FastifyPluginAsync = async (app) => {
	await app.register(authRoutes);
};

export default authModule;
