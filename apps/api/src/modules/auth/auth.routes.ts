import type { FastifyInstance } from 'fastify';
import { loginController, logoutController, refreshController } from './auth.controllers.ts';
import { loginOptions, logoutOptions, refreshOptions } from './auth.options.ts';

export default function authRoutes(app: FastifyInstance) {
	app.post('/login', { schema: loginOptions }, loginController);

	app.post('/refresh', { schema: refreshOptions }, refreshController);

	app.post('/logout', { schema: logoutOptions }, logoutController);
}
