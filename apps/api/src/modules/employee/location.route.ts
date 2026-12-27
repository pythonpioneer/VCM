import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import { listLocationsController } from './location.controllers.ts';
import { locationListOptions } from './location.options.ts';

export default function locationRoutes(app: FastifyInstance) {
	app.get(
		'/locations',
		{
			schema: locationListOptions,
			preHandler: [app.authenticate, app.authorize([Permission.LOCATION_READ_ANY])],
		},
		listLocationsController,
	);
}
