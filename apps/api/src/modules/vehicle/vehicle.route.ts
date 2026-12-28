import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import {
	type CreateVehicleBody,
	createVehicleController,
	getVehicleController,
	getVehicleHistoryByRegistrationController,
	getVehicleHistoryController,
	getVehicleQrCodeController,
	type ListVehiclesQuery,
	listVehiclesController,
	type VehicleHistoryParams,
	type VehicleParams,
	type VehicleRegistrationHistoryParams,
} from './vehicle.controller.ts';
import {
	vehicleCreateOptions,
	vehicleGetOptions,
	vehicleHistoryOptions,
	vehicleListOptions,
	vehicleQrCodeOptions,
	vehicleRegistrationHistoryOptions,
} from './vehicle.option.ts';

export default function vehicleRoutes(app: FastifyInstance) {
	app.get<{ Querystring: ListVehiclesQuery }>(
		'/',
		{
			schema: vehicleListOptions,
			preHandler: [
				app.authenticate,
				app.authorizeAny([Permission.VEHICLE_READ_ANY, Permission.VEHICLE_READ_LOCATION]),
			],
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

	app.get<{ Params: VehicleHistoryParams }>(
		'/:vehicleId/history',
		{
			schema: vehicleHistoryOptions,
			preHandler: [app.authenticate, app.authorize([Permission.VEHICLE_READ_HISTORY])],
		},
		getVehicleHistoryController,
	);

	app.get<{ Params: VehicleRegistrationHistoryParams }>(
		'/registration/:registrationNumber/history',
		{
			schema: vehicleRegistrationHistoryOptions,
			preHandler: [app.authenticate, app.authorize([Permission.VEHICLE_READ_HISTORY])],
		},
		getVehicleHistoryByRegistrationController,
	);

	app.get<{ Params: { registrationNumber: string } }>(
		'/registration/:registrationNumber/qr',
		{
			schema: vehicleQrCodeOptions,
			preHandler: [app.authenticate, app.authorize([Permission.QR_READ])],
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
