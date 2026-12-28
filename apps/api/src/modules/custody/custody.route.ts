import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import {
	acceptHandoverController,
	createHandoverController,
	dropoffHandoverController,
	listPendingHandoversController,
} from './custody.controller.ts';
import {
	acceptHandoverOptions,
	createHandoverOptions,
	dropoffHandoverOptions,
	pendingHandoverListOptions,
} from './custody.option.ts';
import type {
	AcceptHandoverBody,
	CreateHandoverBody,
	DropoffHandoverBody,
} from './custody.schema.ts';

export default function custodyRoutes(app: FastifyInstance) {
	app.get(
		'/handovers/pending',
		{
			schema: pendingHandoverListOptions,
			preHandler: [app.authenticate, app.authorize([Permission.CUSTODY_ACCEPT])],
		},
		listPendingHandoversController,
	);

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
