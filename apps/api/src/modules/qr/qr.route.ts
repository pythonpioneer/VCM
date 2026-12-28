import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import {
	getEmployeeQrCodeController,
	getLocationQrCodeController,
	getVehicleQrCodeController,
	type QrParams,
	type VehicleQrParams,
} from './qr.controller.ts';
import { employeeQrCodeOptions, locationQrCodeOptions, vehicleQrCodeOptions } from './qr.option.ts';

export default function qrRoutes(app: FastifyInstance) {
	// QR payloads are opaque UUIDs; only admin/OM can generate them for operational use.
	app.get<{ Params: VehicleQrParams }>(
		'/vehicles/:registrationNumber',
		{
			schema: vehicleQrCodeOptions,
			preHandler: [app.authenticate, app.authorize([Permission.QR_READ])],
		},
		getVehicleQrCodeController,
	);

	app.get<{ Params: QrParams }>(
		'/employees/:entityId',
		{
			schema: employeeQrCodeOptions,
			preHandler: [app.authenticate, app.authorize([Permission.QR_READ])],
		},
		getEmployeeQrCodeController,
	);

	app.get<{ Params: QrParams }>(
		'/locations/:entityId',
		{
			schema: locationQrCodeOptions,
			preHandler: [app.authenticate, app.authorize([Permission.QR_READ])],
		},
		getLocationQrCodeController,
	);
}
