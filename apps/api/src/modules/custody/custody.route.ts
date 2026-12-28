import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import {
	acceptHandoverController,
	createHandoverController,
	dropoffHandoverController,
} from './custody.controller.ts';
import {
	acceptHandoverOptions,
	createHandoverOptions,
	dropoffHandoverOptions,
} from './custody.option.ts';
import type {
	AcceptHandoverBody,
	CreateHandoverBody,
	DropoffHandoverBody,
} from './custody.schema.ts';

export default function custodyRoutes(app: FastifyInstance) {
	app.post<{ Body: CreateHandoverBody }>(
		'/handovers',
		{
			schema: createHandoverOptions,
			preHandler: [app.authenticate, app.authorize([Permission.CUSTODY_TRANSFER])],
		},
		createHandoverController,
	);

	app.post<{ Body: DropoffHandoverBody }>(
		'/handovers/dropoff',
		{
			schema: dropoffHandoverOptions,
			preHandler: [app.authenticate, app.authorize([Permission.CUSTODY_TRANSFER])],
		},
		dropoffHandoverController,
	);

	app.post<{ Body: AcceptHandoverBody }>(
		'/handovers/accept',
		{
			schema: acceptHandoverOptions,
			preHandler: [app.authenticate, app.authorize([Permission.CUSTODY_ACCEPT])],
		},
		acceptHandoverController,
	);
}
