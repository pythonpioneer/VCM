import type { Prisma, VehicleStatus } from '@vcm/database/client';
import type { DatabaseService } from '#/lib/db/database.ts';
import type { VehicleAccessScope } from './vehicle.access.ts';

export interface VehicleRecord {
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
	createdAt: Date;
	updatedAt: Date;
}

export interface VehicleDetailRecord extends VehicleRecord {
	qrCode: string;
}

export interface CreateVehicleRecordInput {
	vehicleCode: string;
	chassisNumber: string;
	engineNumber: string | null;
	registrationNumber: string | null;
	brand: string;
	model: string;
	variant: string | null;
	color: string | null;
	status?: VehicleStatus;
	procurementLocationId: string;
	registeredById: string;
}

export interface VehicleListResult {
	vehicles: VehicleRecord[];
	total: number;
}

const vehiclePublicSelect = {
	id: true,
	vehicleCode: true,
	chassisNumber: true,
	engineNumber: true,
	registrationNumber: true,
	brand: true,
	model: true,
	variant: true,
	color: true,
	status: true,
	procurementLocationId: true,
	registeredById: true,
	createdAt: true,
	updatedAt: true,
} as const;

const vehicleDetailSelect = {
	...vehiclePublicSelect,
	qrCode: true,
} as const;

const vehicleQrCodeSelect = {
	qrCode: true,
} as const;

export async function findAllVehicles(
	database: DatabaseService,
	scope: VehicleAccessScope,
): Promise<VehicleListResult> {
	const where = getVehicleScopeWhere(scope);

	const vehicles = await database.client.vehicle.findMany({
		where,
		orderBy: { createdAt: 'desc' },
	});

	return { vehicles, total: vehicles.length };
}

export async function findVehicleById(
	database: DatabaseService,
	vehicleId: string,
): Promise<VehicleDetailRecord | null> {
	return database.client.vehicle.findUnique({
		where: { id: vehicleId },
		select: vehicleDetailSelect,
	});
}

export async function findVehicleQrCodeById(
	database: DatabaseService,
	vehicleId: string,
): Promise<{ qrCode: string } | null> {
	return database.client.vehicle.findUnique({
		where: { id: vehicleId },
		select: vehicleQrCodeSelect,
	});
}

export async function createVehicleRecord(
	database: DatabaseService,
	input: CreateVehicleRecordInput,
): Promise<VehicleDetailRecord> {
	return database.client.vehicle.create({
		data: {
			vehicleCode: input.vehicleCode,
			chassisNumber: input.chassisNumber,
			engineNumber: input.engineNumber,
			registrationNumber: input.registrationNumber,
			brand: input.brand,
			model: input.model,
			variant: input.variant,
			color: input.color,
			...(input.status === undefined ? {} : { status: input.status }),
			procurementLocationId: input.procurementLocationId,
			registeredById: input.registeredById,
		},
		select: vehicleDetailSelect,
	});
}

function getVehicleScopeWhere(scope: VehicleAccessScope): Prisma.VehicleWhereInput {
	switch (scope.type) {
		case 'ALL':
			return {};

		case 'LOCATION':
			return {
				currentLocationId: scope.locationId,
			};

		case 'CUSTODY':
			return {
				currentCustodianId: scope.employeeId,
			};

		default: {
			const exhaustive: never = scope;
			throw new Error(`Unsupported vehicle scope: ${exhaustive}`);
		}
	}
}
