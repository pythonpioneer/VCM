import type { FastifyPluginAsync } from 'fastify';
import locationRoutes from './location.route.ts';

const locationModule: FastifyPluginAsync = async (app) => {
	await app.register(locationRoutes);
};

export default locationModule;
