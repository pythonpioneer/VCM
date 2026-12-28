import type { Static } from '@sinclair/typebox';
import type { FastifyRequest } from 'fastify';
import type { qrParamsSchema, vehicleQrParamsSchema } from './qr.schema.ts';
import { getEmployeeQrCode, getLocationQrCode, getVehicleQrCode } from './qr.service.ts';

export type QrParams = Static<typeof qrParamsSchema>;
export type VehicleQrParams = Static<typeof vehicleQrParamsSchema>;

export async function getVehicleQrCodeController(
	request: FastifyRequest<{ Params: VehicleQrParams }>,
): Promise<{ qrCode: string }> {
	return getVehicleQrCode(request.server.database, request.params.registrationNumber);
}

export async function getEmployeeQrCodeController(
	request: FastifyRequest<{ Params: QrParams }>,
): Promise<{ qrCode: string }> {
	return getEmployeeQrCode(request.server.database, request.params.entityId);
}

export async function getLocationQrCodeController(
	request: FastifyRequest<{ Params: QrParams }>,
): Promise<{ qrCode: string }> {
	return getLocationQrCode(request.server.database, request.params.entityId);
}
