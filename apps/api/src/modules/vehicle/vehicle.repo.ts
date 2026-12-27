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
	procurementLocationName: string;
	registeredById: string;
	registeredByPersonName: string;
	currentLocationId: string | null;
	currentLocationName: string | null;
	currentCustodianId: string | null;
	currentCustodianName: string | null;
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

export interface VehicleListFilters {
	search?: string;
	locationCode?: string;
	locationName?: string;
	addedBy?: string;
	addedFrom?: Date;
	addedTo?: Date;
	sortBy: 'createdAt' | 'vehicleName';
	sortOrder: 'asc' | 'desc';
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
	procurementLocation: { select: { name: true } },
	registeredById: true,
	registeredBy: { select: { name: true } },
	currentLocationId: true,
	currentLocation: { select: { name: true } },
	currentCustodianId: true,
	currentCustodian: { select: { name: true } },
	createdAt: true,
	updatedAt: true,
} as const;

const vehicleDetailSelect = {
	...vehiclePublicSelect,
	qrCode: true,
} as const;

interface VehicleRow {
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
	procurementLocation: { name: string };
	registeredById: string;
	registeredBy: { name: string };
	currentLocationId: string | null;
	currentLocation: { name: string } | null;
	currentCustodianId: string | null;
	currentCustodian: { name: string } | null;
	createdAt: Date;
	updatedAt: Date;
}

interface VehicleDetailRow extends VehicleRow {
	qrCode: string;
}

function toVehicleRecord(row: VehicleRow): VehicleRecord {
	return {
		id: row.id,
		vehicleCode: row.vehicleCode,
		chassisNumber: row.chassisNumber,
		engineNumber: row.engineNumber,
		registrationNumber: row.registrationNumber,
		brand: row.brand,
		model: row.model,
		variant: row.variant,
		color: row.color,
		status: row.status,
		procurementLocationId: row.procurementLocationId,
		procurementLocationName: row.procurementLocation.name,
		registeredById: row.registeredById,
		registeredByPersonName: row.registeredBy.name,
		currentLocationId: row.currentLocationId,
		currentLocationName: row.currentLocation?.name ?? null,
		currentCustodianId: row.currentCustodianId,
		currentCustodianName: row.currentCustodian?.name ?? null,
		createdAt: row.createdAt,
		updatedAt: row.updatedAt,
	};
}

function toVehicleDetailRecord(row: VehicleDetailRow): VehicleDetailRecord {
	return {
		...toVehicleRecord(row),
		qrCode: row.qrCode,
	};
}

const vehicleQrCodeSelect = {
	qrCode: true,
} as const;

export async function findAllVehicles(
	database: DatabaseService,
	scope: VehicleAccessScope,
	filters: VehicleListFilters,
): Promise<VehicleListResult> {
	const where = getVehicleListWhere(scope, filters);
	const orderBy = getVehicleOrderBy(filters);

	const [rows, total] = await Promise.all([
		database.client.vehicle.findMany({
			where,
			select: vehiclePublicSelect,
			orderBy,
		}),
		database.client.vehicle.count({ where }),
	]);

	return { vehicles: rows.map(toVehicleRecord), total };
}

export async function findVehicleById(
	database: DatabaseService,
	vehicleId: string,
): Promise<VehicleDetailRecord | null> {
	const row = await database.client.vehicle.findUnique({
		where: { id: vehicleId },
		select: vehicleDetailSelect,
	});
	return row === null ? null : toVehicleDetailRecord(row);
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
	// Business invariant: a newly procured vehicle is at the procurement location
	// and has no employee custodian. `registeredById` is the audit actor, not custody.
	const row = await database.client.vehicle.create({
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
			currentLocationId: input.procurementLocationId,
			currentCustodianId: null,
		},
		select: vehicleDetailSelect,
	});
	return toVehicleDetailRecord(row);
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

function getVehicleListWhere(
	scope: VehicleAccessScope,
	filters: VehicleListFilters,
): Prisma.VehicleWhereInput {
	const and: Prisma.VehicleWhereInput[] = [getVehicleScopeWhere(scope)];

	if (filters.search !== undefined) {
		const q = filters.search;
		and.push({
			OR: [
				{ brand: { contains: q, mode: 'insensitive' } },
				{ model: { contains: q, mode: 'insensitive' } },
				{ variant: { contains: q, mode: 'insensitive' } },
				{ vehicleCode: { contains: q, mode: 'insensitive' } },
				{ chassisNumber: { contains: q, mode: 'insensitive' } },
				{ engineNumber: { contains: q, mode: 'insensitive' } },
				{ registrationNumber: { contains: q, mode: 'insensitive' } },
			],
		});
	}

	if (filters.locationCode !== undefined || filters.locationName !== undefined) {
		and.push({
			currentLocation: {
				is: {
					...(filters.locationCode === undefined
						? {}
						: { code: { equals: filters.locationCode, mode: 'insensitive' as const } }),
					...(filters.locationName === undefined
						? {}
						: {
								name: {
									contains: filters.locationName,
									mode: 'insensitive' as const,
								},
							}),
				},
			},
		});
	}

	if (filters.addedBy !== undefined) {
		and.push({
			registeredBy: { is: { name: { contains: filters.addedBy, mode: 'insensitive' } } },
		});
	}

	if (filters.addedFrom !== undefined || filters.addedTo !== undefined) {
		and.push({
			createdAt: {
				...(filters.addedFrom === undefined ? {} : { gte: filters.addedFrom }),
				...(filters.addedTo === undefined ? {} : { lte: filters.addedTo }),
			},
		});
	}

	return and.length === 1 ? and[0] : { AND: and };
}

function getVehicleOrderBy(filters: VehicleListFilters): Prisma.VehicleOrderByWithRelationInput[] {
	if (filters.sortBy === 'vehicleName') {
		return [
			{ brand: filters.sortOrder },
			{ model: filters.sortOrder },
			{ variant: filters.sortOrder },
			{ createdAt: 'desc' },
		];
	}

	return [{ createdAt: filters.sortOrder }];
}
