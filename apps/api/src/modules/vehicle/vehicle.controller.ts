import type { Static } from '@sinclair/typebox';
import type { VehicleStatus } from '@vcm/database/client';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import { getVehicleQrCode } from '#/modules/qr/qr.service.ts';
import { getVehicleAccessScope } from './vehicle.access.ts';
import type { VehicleDetailRecord, VehicleRecord } from './vehicle.repo.ts';
import type {
	vehicleCreateBodySchema,
	vehicleListQuerySchema,
	vehicleParamsSchema,
} from './vehicle.schema.ts';
import { createVehicle, getVehicleById, listVehicles } from './vehicle.service.ts';

export type CreateVehicleBody = Static<typeof vehicleCreateBodySchema>;
export type VehicleParams = Static<typeof vehicleParamsSchema>;
export type ListVehiclesQuery = Static<typeof vehicleListQuerySchema>;

export interface VehicleListItem {
	id: string;
	vehicleCode: string;
	chassisNumber: string;
	engineNumber: string | null;
	registrationNumber: string | null;
	brand: string;
	model: string;
	variant: string | null;
	color: string | null;
	status: VehicleStatus;
	procurementLocationId: string;
	procurementLocationName: string;
	registeredById: string;
	registeredByPersonName: string;
	currentLocationId: string | null;
	currentLocationName: string | null;
	currentCustodianId: string | null;
	currentCustodianName: string | null;
	createdAt: string;
	updatedAt: string;
}

export type VehicleDetailItem = VehicleListItem;

export interface VehicleListResponse {
	vehicles: VehicleListItem[];
	total: number;
}

function toVehicleListItem(vehicle: VehicleRecord): VehicleListItem {
	return {
		id: vehicle.id,
		vehicleCode: vehicle.vehicleCode,
		chassisNumber: vehicle.chassisNumber,
		engineNumber: vehicle.engineNumber,
		registrationNumber: vehicle.registrationNumber,
		brand: vehicle.brand,
		model: vehicle.model,
		variant: vehicle.variant,
		color: vehicle.color,
		status: vehicle.status,
		procurementLocationId: vehicle.procurementLocationId,
		procurementLocationName: vehicle.procurementLocationName,
		registeredById: vehicle.registeredById,
		registeredByPersonName: vehicle.registeredByPersonName,
		currentLocationId: vehicle.currentLocationId,
		currentLocationName: vehicle.currentLocationName,
		currentCustodianId: vehicle.currentCustodianId,
		currentCustodianName: vehicle.currentCustodianName,
		createdAt: vehicle.createdAt.toISOString(),
		updatedAt: vehicle.updatedAt.toISOString(),
	};
}

function toVehicleDetailItem(vehicle: VehicleDetailRecord): VehicleDetailItem {
	return toVehicleListItem(vehicle);
}

export async function listVehiclesController(
	request: FastifyRequest<{ Querystring: ListVehiclesQuery }>,
): Promise<VehicleListResponse> {
	const auth = request.auth;

	if (!auth) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	const scope = getVehicleAccessScope(auth);

	const result = await listVehicles(
		request.server.database,
		request.server.redis,
		request.log,
		scope,
		request.query,
	);
	return {
		vehicles: result.vehicles.map(toVehicleListItem),
		total: result.total,
	};
}

export async function getVehicleController(
	request: FastifyRequest<{ Params: VehicleParams }>,
): Promise<VehicleDetailItem> {
	const vehicle = await getVehicleById(request.server.database, request.params.vehicleId);
	return toVehicleDetailItem(vehicle);
}

export async function getVehicleQrCodeController(
	request: FastifyRequest<{ Params: { registrationNumber: string } }>,
): Promise<{ qrCode: string }> {
	return getVehicleQrCode(request.server.database, request.params.registrationNumber);
}

export async function createVehicleController(
	request: FastifyRequest<{ Body: CreateVehicleBody }>,
	reply: FastifyReply,
): Promise<void> {
	const employeeId = request.auth?.employeeId;
	if (employeeId === undefined) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	const vehicle = await createVehicle(
		request.server.database,
		request.server.redis,
		request.log,
		employeeId,
		request.body,
	);
	reply.code(StatusCode.CREATED).send(toVehicleDetailItem(vehicle));
}
