import type { FastifyPluginAsync } from 'fastify';
import employeeRoutes from './employee.route.ts';

const employeeModule: FastifyPluginAsync = async (app) => {
	await app.register(employeeRoutes);
};

export default employeeModule;
