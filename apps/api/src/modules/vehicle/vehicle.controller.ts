import type { Static } from '@sinclair/typebox';
import type { VehicleStatus } from '@vcm/database/client';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { VehicleRecord } from './vehicle.repo.ts';
import type { vehicleCreateBodySchema } from './vehicle.schema.ts';
import { createVehicle, listVehicles } from './vehicle.service.ts';

export type CreateVehicleBody = Static<typeof vehicleCreateBodySchema>;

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
	registeredById: string;
	createdAt: string;
	updatedAt: string;
}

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
		registeredById: vehicle.registeredById,
		createdAt: vehicle.createdAt.toISOString(),
		updatedAt: vehicle.updatedAt.toISOString(),
	};
}

export async function listVehiclesController(
	request: FastifyRequest,
): Promise<VehicleListResponse> {
	const result = await listVehicles(request.server.database);
	return {
		vehicles: result.vehicles.map(toVehicleListItem),
		total: result.total,
	};
}

export async function createVehicleController(
	request: FastifyRequest<{ Body: CreateVehicleBody }>,
	reply: FastifyReply,
): Promise<void> {
	const employeeId = request.auth?.employeeId;
	if (employeeId === undefined) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	const vehicle = await createVehicle(request.server.database, employeeId, request.body);
	reply.code(StatusCode.CREATED).send(toVehicleListItem(vehicle));
}
