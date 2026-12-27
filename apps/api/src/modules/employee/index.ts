import type { FastifyPluginAsync } from 'fastify';
import employeeRoutes from './employee.route.ts';
import locationRoutes from './location.route.ts';

const employeeModule: FastifyPluginAsync = async (app) => {
	await app.register(employeeRoutes);
	await app.register(locationRoutes);
};

export default employeeModule;
