import type { FastifyPluginAsync } from 'fastify';
import qrRoutes from './qr.route.ts';

const qrModule: FastifyPluginAsync = async (app) => {
	await app.register(qrRoutes);
};

export default qrModule;
