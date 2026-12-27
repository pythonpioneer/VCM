import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import {
	type CreateVehicleBody,
	createVehicleController,
	listVehiclesController,
} from './vehicle.controller.ts';
import { vehicleCreateOptions, vehicleListOptions } from './vehicle.option.ts';

export default function vehicleRoutes(app: FastifyInstance) {
	app.get(
		'/',
		{
			schema: vehicleListOptions,
			preHandler: [app.authenticate, app.authorize([Permission.VEHICLE_READ_ANY])],
		},
		listVehiclesController,
	);

	app.post<{ Body: CreateVehicleBody }>(
		'/',
		{
			schema: vehicleCreateOptions,
			preHandler: [app.authenticate, app.authorize([Permission.VEHICLE_CREATE])],
		},
		createVehicleController,
	);
}
