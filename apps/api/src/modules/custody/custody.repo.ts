import {
	CustodyType,
	type EmployeeRole,
	type HandoverMedium,
	HandoverStatus,
	type LocationType,
	type Prisma,
	VehicleStatus,
} from '@vcm/database/client';
import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';

export interface VehicleForHandover {
	id: string;
	status: VehicleStatus;
	currentLocationId: string | null;
	currentCustodianId: string | null;
}

export interface LocationForHandover {
	id: string;
	type: LocationType;
	isActive: boolean;
}

export interface EmployeeForHandover {
	id: string;
	role: EmployeeRole;
	isActive: boolean;
}

export interface HandoverRecord {
	id: string;
	vehicleId: string;
	medium: HandoverMedium;
	logisticServiceVehicleNumber: string | null;
	fromType: CustodyType;
	fromLocationId: string | null;
	fromEmployeeId: string | null;
	toType: CustodyType;
	toLocationId: string | null;
	toEmployeeId: string | null;
	targetLocationId: string | null;
	initiatedById: string;
	respondedById: string | null;
	status: HandoverStatus;
	remarks: string | null;
	expiresAt: Date | null;
	createdAt: Date;
	respondedAt: Date | null;
}

export type PendingHandoverScope =
	| { type: 'ALL' }
	| { type: 'EMPLOYEE'; employeeId: string }
	| { type: 'LOCATION'; locationId: string };

export interface HandoverVehicleSummary {
	id: string;
	vehicleCode: string;
	brand: string;
	model: string;
	variant: string | null;
	color: string | null;
	registrationNumber: string | null;
	status: VehicleStatus;
}

export interface HandoverLocationSummary {
	id: string;
	code: string;
	name: string;
	type: LocationType;
}

export interface HandoverEmployeeSummary {
	id: string;
	employeeCode: string;
	name: string;
}

export interface PendingHandoverRecord extends HandoverRecord {
	vehicle: HandoverVehicleSummary;
	fromLocation: HandoverLocationSummary | null;
	toLocation: HandoverLocationSummary | null;
	targetLocation: HandoverLocationSummary | null;
	toEmployee: HandoverEmployeeSummary | null;
	initiatedBy: HandoverEmployeeSummary;
}

export interface PendingHandoverListResult {
	handovers: PendingHandoverRecord[];
	total: number;
}

export interface CreateHandoverRecordInput {
	vehicleId: string;
	medium: HandoverMedium;
	logisticServiceVehicleNumber: string | null;
	fromType: CustodyType;
	fromLocationId: string | null;
	fromEmployeeId: string | null;
	toType: CustodyType;
	toLocationId: string | null;
	toEmployeeId: string | null;
	targetLocationId: string;
	initiatedById: string;
	remarks: string | null;
	expiresAt: Date | null;
}

export interface MarkVehicleInTransitInput {
	vehicleId: string;
	fromLocationId: string;
}

export interface UpdateVehicleCustodyInput {
	vehicleId: string;
	fromType: CustodyType;
	fromLocationId: string | null;
	fromEmployeeId: string | null;
	toType: CustodyType;
	toLocationId: string | null;
	toEmployeeId: string | null;
	nextStatus: VehicleStatus;
}

export interface CreateVehicleMovementInput {
	vehicleId: string;
	handoverId: string;
	medium: HandoverMedium;
	logisticServiceVehicleNumber: string | null;
	fromType: CustodyType;
	fromLocationId: string | null;
	fromEmployeeId: string | null;
	toType: CustodyType;
	toLocationId: string | null;
	toEmployeeId: string | null;
	initiatedById: string;
	acceptedById: string;
	remarks: string | null;
	movedAt: Date;
}

export interface CreateVehicleStatusHistoryInput {
	vehicleId: string;
	handoverId: string;
	fromStatus: VehicleStatus;
	toStatus: VehicleStatus;
	changedById: string;
	changedAt: Date;
}

export type CustodyTransactionClient = Prisma.TransactionClient;

const handoverSelect = {
	id: true,
	vehicleId: true,
	medium: true,
	logisticServiceVehicleNumber: true,
	fromType: true,
	fromLocationId: true,
	fromEmployeeId: true,
	toType: true,
	toLocationId: true,
	toEmployeeId: true,
	targetLocationId: true,
	initiatedById: true,
	respondedById: true,
	status: true,
	remarks: true,
	expiresAt: true,
	createdAt: true,
	respondedAt: true,
} as const;

const handoverVehicleSummarySelect = {
	id: true,
	vehicleCode: true,
	brand: true,
	model: true,
	variant: true,
	color: true,
	registrationNumber: true,
	status: true,
} as const;

const handoverLocationSummarySelect = {
	id: true,
	code: true,
	name: true,
	type: true,
} as const;

const handoverEmployeeSummarySelect = {
	id: true,
	employeeCode: true,
	name: true,
} as const;

const pendingHandoverSelect = {
	...handoverSelect,
	vehicle: { select: handoverVehicleSummarySelect },
	fromLocation: { select: handoverLocationSummarySelect },
	toLocation: { select: handoverLocationSummarySelect },
	targetLocation: { select: handoverLocationSummarySelect },
	toEmployee: { select: handoverEmployeeSummarySelect },
	initiatedBy: { select: handoverEmployeeSummarySelect },
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPrismaErrorCode(error: unknown): string | undefined {
	return isRecord(error) && typeof error.code === 'string' ? error.code : undefined;
}

const vehicleForHandoverSelect = {
	id: true,
	status: true,
	currentLocationId: true,
	currentCustodianId: true,
} as const;

export async function findVehicleForHandover(
	client: CustodyTransactionClient,
	vehicleId: string,
): Promise<VehicleForHandover | null> {
	return client.vehicle.findUnique({
		where: { id: vehicleId },
		select: vehicleForHandoverSelect,
	});
}

export async function findVehicleForHandoverByRegistrationNumber(
	client: CustodyTransactionClient,
	registrationNumber: string,
): Promise<VehicleForHandover | null> {
	// RC lookup is case-insensitive so manually typed lowercase numbers resolve
	// to the same vehicle as the uppercase value stored by vehicle creation.
	return client.vehicle.findFirst({
		where: {
			registrationNumber: {
				equals: registrationNumber,
				mode: 'insensitive',
			},
		},
		select: vehicleForHandoverSelect,
	});
}

export async function findLocationForHandover(
	client: CustodyTransactionClient,
	locationId: string,
): Promise<LocationForHandover | null> {
	return client.location.findUnique({
		where: { id: locationId },
		select: {
			id: true,
			type: true,
			isActive: true,
		},
	});
}

export async function findEmployeeForHandover(
	client: CustodyTransactionClient,
	employeeId: string,
): Promise<EmployeeForHandover | null> {
	return client.employee.findUnique({
		where: { id: employeeId },
		select: {
			id: true,
			role: true,
			isActive: true,
		},
	});
}

export async function findRunnerCustodyVehicle(
	client: CustodyTransactionClient,
	runnerId: string,
): Promise<VehicleForHandover | null> {
	// The DB partial unique index guarantees at most one row, so findFirst is exact.
	return client.vehicle.findFirst({
		where: { currentCustodianId: runnerId },
		select: vehicleForHandoverSelect,
	});
}

export async function findLivePendingHandoverForRunner(
	client: CustodyTransactionClient,
	runnerId: string,
	now: Date,
): Promise<{ id: string } | null> {
	return client.vehicleHandover.findFirst({
		where: {
			toEmployeeId: runnerId,
			status: HandoverStatus.PENDING,
			expiresAt: { gt: now },
		},
		select: { id: true },
	});
}

export async function findPendingHandoverForVehicle(
	client: CustodyTransactionClient,
	vehicleId: string,
): Promise<HandoverRecord | null> {
	return client.vehicleHandover.findFirst({
		where: { vehicleId, status: HandoverStatus.PENDING },
		orderBy: { createdAt: 'desc' },
		select: handoverSelect,
	});
}

export async function findPendingHandovers(
	database: DatabaseService,
	scope: PendingHandoverScope,
	now: Date,
): Promise<PendingHandoverListResult> {
	// Recipient fields are always filtered here so callers cannot widen visibility.
	const scopeFilter: Prisma.VehicleHandoverWhereInput =
		scope.type === 'EMPLOYEE'
			? { toType: CustodyType.EMPLOYEE, toEmployeeId: scope.employeeId }
			: scope.type === 'LOCATION'
				? { toType: CustodyType.LOCATION, toLocationId: scope.locationId }
				: {};

	const where: Prisma.VehicleHandoverWhereInput = {
		status: HandoverStatus.PENDING,
		// Expired runner handovers are not actionable; logistics handovers have no expiry.
		OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
		...scopeFilter,
	};

	const rows = await database.client.vehicleHandover.findMany({
		where,
		orderBy: { createdAt: 'desc' },
		select: pendingHandoverSelect,
	});

	return { handovers: rows, total: rows.length };
}

export async function findLatestAcceptedPickup(
	client: CustodyTransactionClient,
	vehicleId: string,
	runnerId: string,
): Promise<{ targetLocationId: string | null } | null> {
	return client.vehicleHandover.findFirst({
		where: {
			vehicleId,
			fromType: 'LOCATION',
			toType: 'EMPLOYEE',
			toEmployeeId: runnerId,
			status: HandoverStatus.ACCEPTED,
		},
		orderBy: { respondedAt: 'desc' },
		select: { targetLocationId: true },
	});
}

export async function expireStaleHandoversForVehicle(
	client: CustodyTransactionClient,
	vehicleId: string,
	now: Date,
): Promise<number> {
	// Lazy timeout cleanup keeps re-initiation unblocked without a background job.
	const result = await client.vehicleHandover.updateMany({
		where: {
			vehicleId,
			status: HandoverStatus.PENDING,
			expiresAt: { lte: now },
		},
		data: { status: HandoverStatus.EXPIRED },
	});
	return result.count;
}

export async function markHandoverExpired(
	client: CustodyTransactionClient,
	handoverId: string,
	now: Date,
): Promise<boolean> {
	const result = await client.vehicleHandover.updateMany({
		where: {
			id: handoverId,
			status: HandoverStatus.PENDING,
			expiresAt: { lte: now },
		},
		data: { status: HandoverStatus.EXPIRED },
	});
	return result.count > 0;
}

export async function claimHandoverForAcceptance(
	client: CustodyTransactionClient,
	handoverId: string,
	acceptedById: string,
	now: Date,
): Promise<boolean> {
	// Conditional update is the concurrency guard: only one scanner can claim it.
	const result = await client.vehicleHandover.updateMany({
		where: {
			id: handoverId,
			status: HandoverStatus.PENDING,
			OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
		},
		data: {
			status: HandoverStatus.ACCEPTED,
			respondedById: acceptedById,
			respondedAt: now,
		},
	});
	return result.count === 1;
}

export async function createHandoverRecord(
	client: CustodyTransactionClient,
	input: CreateHandoverRecordInput,
): Promise<HandoverRecord> {
	try {
		return await client.vehicleHandover.create({
			data: {
				vehicleId: input.vehicleId,
				medium: input.medium,
				logisticServiceVehicleNumber: input.logisticServiceVehicleNumber,
				fromType: input.fromType,
				fromLocationId: input.fromLocationId,
				fromEmployeeId: input.fromEmployeeId,
				toType: input.toType,
				toLocationId: input.toLocationId,
				toEmployeeId: input.toEmployeeId,
				targetLocationId: input.targetLocationId,
				initiatedById: input.initiatedById,
				remarks: input.remarks,
				expiresAt: input.expiresAt,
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

export async function markVehicleInTransitForLogistics(
	client: CustodyTransactionClient,
	input: MarkVehicleInTransitInput,
): Promise<boolean> {
	// Conditional update protects against concurrent custody changes at the source.
	const result = await client.vehicle.updateMany({
		where: {
			id: input.vehicleId,
			status: { not: VehicleStatus.SOLD },
			currentLocationId: input.fromLocationId,
			currentCustodianId: null,
		},
		data: { status: VehicleStatus.IN_TRANSIT },
	});
	return result.count === 1;
}

export async function updateVehicleCustodyForAcceptance(
	client: CustodyTransactionClient,
	input: UpdateVehicleCustodyInput,
): Promise<boolean> {
	// Conditional update ensures the vehicle still has the exact source custody
	// observed by the handover; concurrent custody changes abort the transaction.
	const result = await client.vehicle.updateMany({
		where: {
			id: input.vehicleId,
			status: { not: VehicleStatus.SOLD },
			currentLocationId: input.fromType === 'LOCATION' ? input.fromLocationId : null,
			currentCustodianId: input.fromType === 'EMPLOYEE' ? input.fromEmployeeId : null,
		},
		data:
			input.toType === 'LOCATION'
				? {
						currentLocationId: input.toLocationId,
						currentCustodianId: null,
						status: input.nextStatus,
					}
				: {
						currentLocationId: null,
						currentCustodianId: input.toEmployeeId,
						status: input.nextStatus,
					},
	});
	return result.count === 1;
}

export async function createVehicleMovement(
	client: CustodyTransactionClient,
	input: CreateVehicleMovementInput,
): Promise<void> {
	await client.vehicleMovement.create({
		data: {
			vehicleId: input.vehicleId,
			handoverId: input.handoverId,
			medium: input.medium,
			logisticServiceVehicleNumber: input.logisticServiceVehicleNumber,
			fromType: input.fromType,
			fromLocationId: input.fromLocationId,
			fromEmployeeId: input.fromEmployeeId,
			toType: input.toType,
			toLocationId: input.toLocationId,
			toEmployeeId: input.toEmployeeId,
			initiatedById: input.initiatedById,
			acceptedById: input.acceptedById,
			remarks: input.remarks,
			movedAt: input.movedAt,
		},
	});
}

export async function createVehicleStatusHistory(
	client: CustodyTransactionClient,
	input: CreateVehicleStatusHistoryInput,
): Promise<void> {
	await client.vehicleStatusHistory.create({
		data: {
			vehicleId: input.vehicleId,
			handoverId: input.handoverId,
			fromStatus: input.fromStatus,
			toStatus: input.toStatus,
			changedById: input.changedById,
			changedAt: input.changedAt,
		},
	});
}
