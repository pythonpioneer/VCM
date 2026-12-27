import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import {
	type CreateVehicleBody,
	createVehicleController,
	getVehicleController,
	getVehicleQrCodeController,
	listVehiclesController,
	type VehicleParams,
} from './vehicle.controller.ts';
import {
	vehicleCreateOptions,
	vehicleGetOptions,
	vehicleListOptions,
	vehicleQrCodeOptions,
} from './vehicle.option.ts';

export default function vehicleRoutes(app: FastifyInstance) {
	app.get(
		'/',
		{
			schema: vehicleListOptions,
			preHandler: [app.authenticate, app.authorize([Permission.VEHICLE_READ_ANY])],
		},
		listVehiclesController,
	);

	app.get<{ Params: VehicleParams }>(
		'/:vehicleId',
		{
			schema: vehicleGetOptions,
			preHandler: [app.authenticate, app.authorize([Permission.VEHICLE_READ_ANY])],
		},
		getVehicleController,
	);

	app.get<{ Params: VehicleParams }>(
		'/:vehicleId/qr',
		{
			schema: vehicleQrCodeOptions,
			preHandler: [app.authenticate, app.authorize([Permission.VEHICLE_READ_ANY])],
		},
		getVehicleQrCodeController,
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
