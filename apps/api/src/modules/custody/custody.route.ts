import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import { type CreateHandoverBody, createHandoverController } from './custody.controller.ts';
import { createHandoverOptions } from './custody.option.ts';

export default function custodyRoutes(app: FastifyInstance) {
	app.post<{ Body: CreateHandoverBody }>(
		'/handovers',
		{
			schema: createHandoverOptions,
			preHandler: [app.authenticate, app.authorize([Permission.CUSTODY_TRANSFER])],
		},
		createHandoverController,
	);
}
