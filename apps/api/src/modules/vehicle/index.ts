import type { FastifyPluginAsync } from 'fastify';
import vehicleRoutes from './vehicle.route.ts';

const vehicleModule: FastifyPluginAsync = async (app) => {
	await app.register(vehicleRoutes);
};

export default vehicleModule;
