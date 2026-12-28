import type { FastifyPluginAsync } from 'fastify';
import custodyRoutes from './custody.route.ts';

const custodyModule: FastifyPluginAsync = async (app) => {
	await app.register(custodyRoutes);
};

export default custodyModule;
