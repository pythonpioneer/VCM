import { type CustodyType, HandoverStatus } from '@vcm/database/client';
import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';

export interface VehicleForHandover {
	id: string;
	status: string;
	currentLocationId: string | null;
	currentCustodianId: string | null;
}

export interface LocationForHandover {
	id: string;
	type: string;
	isActive: boolean;
}

export interface EmployeeForHandover {
	id: string;
	role: string;
	isActive: boolean;
}

export interface CreateHandoverRecordInput {
	vehicleId: string;
	fromType: CustodyType;
	fromLocationId: string | null;
	fromEmployeeId: string | null;
	toType: CustodyType;
	toLocationId: string | null;
	toEmployeeId: string | null;
	initiatedById: string;
	remarks: string | null;
}

export interface HandoverRecord {
	id: string;
	vehicleId: string;
	status: HandoverStatus;
}

const handoverSelect = {
	id: true,
	vehicleId: true,
	status: true,
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPrismaErrorCode(error: unknown): string | undefined {
	return isRecord(error) && typeof error.code === 'string' ? error.code : undefined;
}

export async function findVehicleForHandover(
	database: DatabaseService,
	vehicleId: string,
): Promise<VehicleForHandover | null> {
	return database.client.vehicle.findUnique({
		where: { id: vehicleId },
		select: {
			id: true,
			status: true,
			currentLocationId: true,
			currentCustodianId: true,
		},
	});
}

export async function findLocationForHandover(
	database: DatabaseService,
	locationId: string,
): Promise<LocationForHandover | null> {
	return database.client.location.findUnique({
		where: { id: locationId },
		select: {
			id: true,
			type: true,
			isActive: true,
		},
	});
}

export async function findEmployeeForHandover(
	database: DatabaseService,
	employeeId: string,
): Promise<EmployeeForHandover | null> {
	return database.client.employee.findUnique({
		where: { id: employeeId },
		select: {
			id: true,
			role: true,
			isActive: true,
		},
	});
}

export async function createHandoverRecord(
	database: DatabaseService,
	input: CreateHandoverRecordInput,
): Promise<HandoverRecord> {
	try {
		return await database.client.vehicleHandover.create({
			data: {
				vehicleId: input.vehicleId,
				fromType: input.fromType,
				fromLocationId: input.fromLocationId,
				fromEmployeeId: input.fromEmployeeId,
				toType: input.toType,
				toLocationId: input.toLocationId,
				toEmployeeId: input.toEmployeeId,
				initiatedById: input.initiatedById,
				remarks: input.remarks,
				status: HandoverStatus.PENDING,
			},
			select: handoverSelect,
		});
	} catch (error) {
		// The partial unique index `vehicle_handovers_one_pending_per_vehicle`
		// enforces one pending handover per vehicle under concurrent requests.
		if (getPrismaErrorCode(error) === 'P2002') {
			throw new HttpError(
				StatusCode.CONFLICT,
				'A pending handover already exists for this vehicle',
			);
		}

		throw error;
	}
}
