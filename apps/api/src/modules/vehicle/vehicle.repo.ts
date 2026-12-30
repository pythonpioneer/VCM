import type {
	CustodyType,
	HandoverMedium,
	HandoverStatus,
	LocationType,
	Prisma,
	VehicleStatus,
} from '@vcm/database/client';
import { normalizeRegistrationNumber } from '@vcm/shared/contracts';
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

export type VehicleDetailRecord = VehicleRecord;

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

export interface VehicleHistoryVehicle {
	id: string;
	vehicleCode: string;
	registrationNumber: string | null;
	status: VehicleStatus;
}

export interface HistoryLocationSummary {
	id: string;
	code: string;
	name: string;
	type: LocationType;
}

export interface HistoryEmployeeSummary {
	id: string;
	employeeCode: string;
	name: string;
}

export interface VehicleMovementHistoryRecord {
	id: string;
	handoverId: string;
	medium: HandoverMedium;
	logisticServiceVehicleNumber: string | null;
	fromType: CustodyType;
	fromLocation: HistoryLocationSummary | null;
	fromEmployee: HistoryEmployeeSummary | null;
	toType: CustodyType;
	toLocation: HistoryLocationSummary | null;
	toEmployee: HistoryEmployeeSummary | null;
	initiatedBy: HistoryEmployeeSummary;
	acceptedBy: HistoryEmployeeSummary;
	remarks: string | null;
	movedAt: Date;
}

export interface VehicleStatusHistoryRecord {
	id: string;
	handoverId: string;
	fromStatus: VehicleStatus;
	toStatus: VehicleStatus;
	changedBy: HistoryEmployeeSummary;
	changedAt: Date;
}

export interface VehicleHandoverTrailRecord {
	id: string;
	status: HandoverStatus;
	medium: HandoverMedium;
	logisticServiceVehicleNumber: string | null;
	fromType: CustodyType;
	fromLocation: HistoryLocationSummary | null;
	fromEmployee: HistoryEmployeeSummary | null;
	toType: CustodyType;
	toLocation: HistoryLocationSummary | null;
	toEmployee: HistoryEmployeeSummary | null;
	targetLocation: HistoryLocationSummary | null;
	initiatedBy: HistoryEmployeeSummary;
	respondedBy: HistoryEmployeeSummary | null;
	remarks: string | null;
	expiresAt: Date | null;
	createdAt: Date;
	respondedAt: Date | null;
}

export interface VehicleHistoryResult {
	vehicle: VehicleHistoryVehicle;
	movements: VehicleMovementHistoryRecord[];
	statusHistory: VehicleStatusHistoryRecord[];
	handovers: VehicleHandoverTrailRecord[];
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

const vehicleDetailSelect = vehiclePublicSelect;

const vehicleHistoryVehicleSelect = {
	id: true,
	vehicleCode: true,
	registrationNumber: true,
	status: true,
} as const;

const historyLocationSelect = {
	id: true,
	code: true,
	name: true,
	type: true,
} as const;

const historyEmployeeSelect = {
	id: true,
	employeeCode: true,
	name: true,
} as const;

const vehicleMovementHistorySelect = {
	id: true,
	handoverId: true,
	medium: true,
	logisticServiceVehicleNumber: true,
	fromType: true,
	fromLocation: { select: historyLocationSelect },
	fromEmployee: { select: historyEmployeeSelect },
	toType: true,
	toLocation: { select: historyLocationSelect },
	toEmployee: { select: historyEmployeeSelect },
	initiatedBy: { select: historyEmployeeSelect },
	acceptedBy: { select: historyEmployeeSelect },
	remarks: true,
	movedAt: true,
} as const;

const vehicleStatusHistorySelect = {
	id: true,
	handoverId: true,
	fromStatus: true,
	toStatus: true,
	changedBy: { select: historyEmployeeSelect },
	changedAt: true,
} as const;

const vehicleHandoverTrailSelect = {
	id: true,
	status: true,
	medium: true,
	logisticServiceVehicleNumber: true,
	fromType: true,
	fromLocation: { select: historyLocationSelect },
	fromEmployee: { select: historyEmployeeSelect },
	toType: true,
	toLocation: { select: historyLocationSelect },
	toEmployee: { select: historyEmployeeSelect },
	targetLocation: { select: historyLocationSelect },
	initiatedBy: { select: historyEmployeeSelect },
	respondedBy: { select: historyEmployeeSelect },
	remarks: true,
	expiresAt: true,
	createdAt: true,
	respondedAt: true,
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
	return row === null ? null : toVehicleRecord(row);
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
	return toVehicleRecord(row);
}

export async function findVehicleHistoryById(
	database: DatabaseService,
	vehicleId: string,
): Promise<VehicleHistoryResult | null> {
	return findVehicleHistory(database, { id: vehicleId });
}

export async function findVehicleHistoryByRegistrationNumber(
	database: DatabaseService,
	registrationNumber: string,
): Promise<VehicleHistoryResult | null> {
	const normalized = normalizeRegistrationNumber(registrationNumber);
	if (normalized === null) {
		return null;
	}
	const vehicle = await database.client.vehicle.findFirst({
		where: {
			registrationNumber: {
				equals: normalized,
				mode: 'insensitive',
			},
		},
		select: vehicleHistoryVehicleSelect,
	});
	return vehicle === null ? null : loadVehicleHistory(database, vehicle);
}

async function findVehicleHistory(
	database: DatabaseService,
	where: Prisma.VehicleWhereUniqueInput,
): Promise<VehicleHistoryResult | null> {
	const vehicle = await database.client.vehicle.findUnique({
		where,
		select: vehicleHistoryVehicleSelect,
	});
	return vehicle === null ? null : loadVehicleHistory(database, vehicle);
}

async function loadVehicleHistory(
	database: DatabaseService,
	vehicle: VehicleHistoryVehicle,
): Promise<VehicleHistoryResult> {
	const [movements, statusHistory, handovers] = await Promise.all([
		database.client.vehicleMovement.findMany({
			where: { vehicleId: vehicle.id },
			select: vehicleMovementHistorySelect,
			orderBy: [{ movedAt: 'desc' }, { id: 'desc' }],
		}),
		database.client.vehicleStatusHistory.findMany({
			where: { vehicleId: vehicle.id },
			select: vehicleStatusHistorySelect,
			orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
		}),
		database.client.vehicleHandover.findMany({
			where: { vehicleId: vehicle.id },
			select: vehicleHandoverTrailSelect,
			orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
		}),
	]);

	return { vehicle, movements, statusHistory, handovers };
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
