import {
	CustodyType,
	EmployeeRole,
	HandoverMedium,
	HandoverStatus,
	LocationType,
	VehicleStatus,
} from '@vcm/database/client';
import {
	normalizeRegistrationNumber,
	REGISTRATION_NUMBER_VALIDATION_MESSAGE,
} from '@vcm/shared/contracts';

import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { AuthContext } from '#/types/fastify.ts';

import {
	claimHandoverForAcceptance,
	createHandoverRecord,
	createVehicleMovement,
	createVehicleStatusHistory,
	expireStaleHandoversForVehicle,
	findEmployeeForHandover,
	findLatestAcceptedPickup,
	findLivePendingHandoverForRunner,
	findLocationForHandover,
	findPendingHandoverForVehicle,
	findPendingHandovers,
	findRunnerCustodyVehicle,
	findVehicleForHandover,
	findVehicleForHandoverByRegistrationNumber,
	type HandoverRecord,
	markHandoverExpired,
	markVehicleInTransitForLogistics,
	type PendingHandoverListResult,
	type PendingHandoverScope,
	updateVehicleCustodyForAcceptance,
} from './custody.repo.ts';

import type {
	AcceptHandoverBody,
	CreateHandoverBody,
	DropoffHandoverBody,
} from './custody.schema.ts';

// Recipients must scan within this window or the initiator must start again.
export const HANDOVER_TTL_MS = 10 * 60 * 1000;

const LOCATION_EMPLOYEE_ROLES: readonly EmployeeRole[] = [
	EmployeeRole.WAREHOUSE_EMPLOYEE,
	EmployeeRole.WORKSHOP_EMPLOYEE,
	EmployeeRole.SHOWROOM_EMPLOYEE,
];

function isLocationEmployeeRole(role: EmployeeRole): boolean {
	return LOCATION_EMPLOYEE_ROLES.includes(role);
}

function isGlobalCustodyManager(role: EmployeeRole): boolean {
	return role === EmployeeRole.ADMIN || role === EmployeeRole.OPERATIONS_MANAGER;
}

function requireRole(auth: AuthContext): EmployeeRole {
	if (!auth.role) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}
	return auth.role;
}

// Pending handovers are visible only to the recipients who can accept them.
function resolvePendingHandoverScope(auth: AuthContext): PendingHandoverScope {
	const role = requireRole(auth);

	if (isGlobalCustodyManager(role)) {
		return { type: 'ALL' };
	}
	if (role === EmployeeRole.RUNNER) {
		return { type: 'EMPLOYEE', employeeId: auth.employeeId };
	}
	if (isLocationEmployeeRole(role)) {
		if (!auth.locationId) {
			throw new HttpError(StatusCode.FORBIDDEN, 'No location assigned to employee');
		}
		return { type: 'LOCATION', locationId: auth.locationId };
	}

	throw new HttpError(StatusCode.FORBIDDEN, 'You are not allowed to view pending handovers');
}

export async function listPendingHandoversService(
	database: DatabaseService,
	auth: AuthContext,
): Promise<PendingHandoverListResult> {
	const scope = resolvePendingHandoverScope(auth);
	return findPendingHandovers(database, scope, new Date());
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPrismaErrorCode(error: unknown): string | undefined {
	return isRecord(error) && typeof error.code === 'string' ? error.code : undefined;
}

function rethrowWriteError(error: unknown, conflictMessage: string): never {
	if (error instanceof HttpError) {
		throw error;
	}
	const code = getPrismaErrorCode(error);
	if (code === 'P2002') {
		throw new HttpError(StatusCode.CONFLICT, conflictMessage);
	}
	if (code === 'P2003') {
		throw new HttpError(StatusCode.BAD_REQUEST, 'Referenced custody record is invalid');
	}
	throw error;
}

function normalizeRemarks(remarks: string | undefined): string | null {
	const normalized = remarks?.trim();
	return normalized ? normalized : null;
}

function normalizeLogisticServiceVehicleNumber(value: string | undefined): string {
	const normalized = value?.trim() ?? '';
	if (!normalized) {
		throw new HttpError(
			StatusCode.BAD_REQUEST,
			'Logistic service vehicle number is required for logistic service handovers',
		);
	}
	if (normalized.length > 64) {
		throw new HttpError(
			StatusCode.BAD_REQUEST,
			'Logistic service vehicle number must be at most 64 characters',
		);
	}
	return normalized;
}

type ResolvedTransport =
	| { medium: typeof HandoverMedium.RUNNER; runnerId: string }
	| {
			medium: typeof HandoverMedium.LOGISTIC_SERVICE;
			logisticServiceVehicleNumber: string;
	  };

// Runner ID keeps older clients working and wins when both transport options are supplied.
function resolveTransport(input: CreateHandoverBody): ResolvedTransport {
	if (input.runnerId) {
		return { medium: HandoverMedium.RUNNER, runnerId: input.runnerId };
	}
	if (input.medium === HandoverMedium.LOGISTIC_SERVICE) {
		return {
			medium: HandoverMedium.LOGISTIC_SERVICE,
			logisticServiceVehicleNumber: normalizeLogisticServiceVehicleNumber(
				input.logisticServiceVehicleNumber,
			),
		};
	}
	throw new HttpError(
		StatusCode.BAD_REQUEST,
		'Runner is required when handover medium is RUNNER',
	);
}

function getHandoverExpiry(now: Date): Date {
	return new Date(now.getTime() + HANDOVER_TTL_MS);
}

function assertCanDispatch(role: EmployeeRole, auth: AuthContext, sourceLocationId: string): void {
	if (isGlobalCustodyManager(role)) {
		return;
	}
	if (isLocationEmployeeRole(role)) {
		if (!auth.locationId || auth.locationId !== sourceLocationId) {
			throw new HttpError(
				StatusCode.FORBIDDEN,
				'Vehicle does not belong to your assigned location',
			);
		}
		return;
	}
	throw new HttpError(StatusCode.FORBIDDEN, 'You are not allowed to initiate vehicle handovers');
}

function assertCanAcceptHandover(
	role: EmployeeRole,
	auth: AuthContext,
	handover: HandoverRecord,
): void {
	if (handover.toType === CustodyType.EMPLOYEE) {
		// Admin/OM explicitly cannot act as runners; only the assigned runner can pick up.
		if (role !== EmployeeRole.RUNNER || handover.toEmployeeId !== auth.employeeId) {
			throw new HttpError(
				StatusCode.FORBIDDEN,
				'Only the assigned runner can accept this handover',
			);
		}
		return;
	}

	// Location recipients can include global managers accepting on the location's behalf.
	if (isGlobalCustodyManager(role)) {
		return;
	}
	if (isLocationEmployeeRole(role)) {
		if (!auth.locationId || auth.locationId !== handover.toLocationId) {
			throw new HttpError(
				StatusCode.FORBIDDEN,
				'Handover is not assigned to your assigned location',
			);
		}
		return;
	}
	throw new HttpError(StatusCode.FORBIDDEN, 'You are not allowed to accept this handover');
}

function assertWorkflowMatchesTarget(handover: HandoverRecord): void {
	if (handover.toType === CustodyType.EMPLOYEE) {
		if (
			handover.medium !== HandoverMedium.RUNNER ||
			handover.fromType !== CustodyType.LOCATION ||
			!handover.toEmployeeId
		) {
			throw new HttpError(StatusCode.CONFLICT, 'Handover does not describe a runner pickup');
		}
		return;
	}
	if (handover.medium === HandoverMedium.LOGISTIC_SERVICE) {
		if (
			handover.fromType !== CustodyType.LOCATION ||
			!handover.fromLocationId ||
			!handover.toLocationId ||
			!handover.logisticServiceVehicleNumber
		) {
			throw new HttpError(
				StatusCode.CONFLICT,
				'Handover does not describe a logistic service delivery',
			);
		}
		return;
	}
	if (handover.fromType !== CustodyType.EMPLOYEE || !handover.toLocationId) {
		throw new HttpError(StatusCode.CONFLICT, 'Handover does not describe a location dropoff');
	}
}

function assertVehicleMatchesSource(
	vehicle: {
		status: VehicleStatus;
		currentLocationId: string | null;
		currentCustodianId: string | null;
	},
	handover: HandoverRecord,
): void {
	if (handover.fromType === CustodyType.LOCATION) {
		if (
			handover.fromLocationId === null ||
			vehicle.currentLocationId !== handover.fromLocationId ||
			vehicle.currentCustodianId !== null ||
			(handover.medium === HandoverMedium.LOGISTIC_SERVICE &&
				vehicle.status !== VehicleStatus.IN_TRANSIT)
		) {
			throw new HttpError(
				StatusCode.CONFLICT,
				'Vehicle custody changed since this handover was initiated',
			);
		}
		return;
	}
	if (
		handover.fromEmployeeId === null ||
		vehicle.currentCustodianId !== handover.fromEmployeeId ||
		vehicle.currentLocationId !== null
	) {
		throw new HttpError(
			StatusCode.CONFLICT,
			'Vehicle custody changed since this handover was initiated',
		);
	}
}

/**
 * Maps a destination location type to the vehicle status applied on acceptance.
 * Customer handoffs belong to the sales workflow and are rejected here.
 */
export function deriveVehicleStatusForLocationType(locationType: LocationType): VehicleStatus {
	switch (locationType) {
		case LocationType.PROCUREMENT_POINT:
			return VehicleStatus.PROCURED;
		case LocationType.WORKSHOP:
			return VehicleStatus.UNDER_REPAIR;
		case LocationType.WAREHOUSE:
		case LocationType.YARD:
		case LocationType.STORE:
			return VehicleStatus.IN_INVENTORY;
		case LocationType.CUSTOMER:
			throw new HttpError(
				StatusCode.BAD_REQUEST,
				'Customer transfers must use the sales workflow',
			);
		default: {
			const exhaustive: never = locationType;
			throw new Error(`Unsupported location type: ${exhaustive}`);
		}
	}
}

type VehicleLookup =
	| { kind: 'vehicleId'; value: string }
	| { kind: 'registrationNumber'; value: string };

/**
 * Requires exactly one dispatch vehicle identifier. RC numbers are normalized
 * with the shared alphanumeric rule before the transaction resolves them.
 */
function resolveVehicleLookup(input: CreateHandoverBody): VehicleLookup {
	const hasVehicleId = input.vehicleId !== undefined;
	const hasRegistrationNumber = input.registrationNumber !== undefined;
	if (hasVehicleId === hasRegistrationNumber) {
		throw new HttpError(
			StatusCode.BAD_REQUEST,
			'Provide either vehicleId or registrationNumber',
		);
	}
	if (input.vehicleId !== undefined) {
		return { kind: 'vehicleId', value: input.vehicleId };
	}
	const registrationNumber = normalizeRegistrationNumber(input.registrationNumber);
	if (registrationNumber === null) {
		throw new HttpError(StatusCode.BAD_REQUEST, REGISTRATION_NUMBER_VALIDATION_MESSAGE);
	}
	return { kind: 'registrationNumber', value: registrationNumber };
}

export async function createHandoverService(
	database: DatabaseService,
	auth: AuthContext,
	input: CreateHandoverBody,
): Promise<HandoverRecord> {
	const actorRole = requireRole(auth);
	const transport = resolveTransport(input);
	const vehicleLookup = resolveVehicleLookup(input);

	try {
		return await database.client.$transaction(async (tx) => {
			const now = new Date();
			const vehicle =
				vehicleLookup.kind === 'vehicleId'
					? await findVehicleForHandover(tx, vehicleLookup.value)
					: await findVehicleForHandoverByRegistrationNumber(tx, vehicleLookup.value);

			if (!vehicle) {
				throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
			}
			if (vehicle.status === VehicleStatus.SOLD) {
				throw new HttpError(StatusCode.CONFLICT, 'Sold vehicles cannot be transferred');
			}
			if (!vehicle.currentLocationId || vehicle.currentCustodianId !== null) {
				throw new HttpError(
					StatusCode.CONFLICT,
					'Vehicle is not currently held at a location',
				);
			}
			const sourceLocationId = vehicle.currentLocationId;
			assertCanDispatch(actorRole, auth, sourceLocationId);

			const destination = await findLocationForHandover(tx, input.destinationLocationId);
			if (!destination?.isActive) {
				throw new HttpError(
					StatusCode.BAD_REQUEST,
					'Destination location not found or inactive',
				);
			}
			// Validate destination eligibility and status mapping before creating the request.
			deriveVehicleStatusForLocationType(destination.type);

			if (destination.id === sourceLocationId) {
				throw new HttpError(
					StatusCode.BAD_REQUEST,
					'Vehicle is already at the destination location',
				);
			}

			if (transport.medium === HandoverMedium.RUNNER) {
				const runner = await findEmployeeForHandover(tx, transport.runnerId);
				if (!runner?.isActive || runner.role !== EmployeeRole.RUNNER) {
					throw new HttpError(
						StatusCode.BAD_REQUEST,
						'Destination runner not found or inactive',
					);
				}

				const runnerCustody = await findRunnerCustodyVehicle(tx, runner.id);
				if (runnerCustody) {
					throw new HttpError(
						StatusCode.CONFLICT,
						'Runner already has a vehicle in custody',
					);
				}

				const runnerPending = await findLivePendingHandoverForRunner(tx, runner.id, now);
				if (runnerPending) {
					throw new HttpError(
						StatusCode.CONFLICT,
						'Runner already has a pending handover',
					);
				}

				// Expire a timed-out request for this vehicle before replacing it.
				await expireStaleHandoversForVehicle(tx, vehicle.id, now);

				return createHandoverRecord(tx, {
					vehicleId: vehicle.id,
					medium: HandoverMedium.RUNNER,
					logisticServiceVehicleNumber: null,
					fromType: CustodyType.LOCATION,
					fromLocationId: sourceLocationId,
					fromEmployeeId: null,
					toType: CustodyType.EMPLOYEE,
					toLocationId: null,
					toEmployeeId: runner.id,
					targetLocationId: destination.id,
					initiatedById: auth.employeeId,
					remarks: normalizeRemarks(input.remarks),
					expiresAt: getHandoverExpiry(now),
				});
			}

			// Logistics handovers have no pickup scan: the vehicle enters transit immediately.
			await expireStaleHandoversForVehicle(tx, vehicle.id, now);
			const handover = await createHandoverRecord(tx, {
				vehicleId: vehicle.id,
				medium: HandoverMedium.LOGISTIC_SERVICE,
				logisticServiceVehicleNumber: transport.logisticServiceVehicleNumber,
				fromType: CustodyType.LOCATION,
				fromLocationId: sourceLocationId,
				fromEmployeeId: null,
				toType: CustodyType.LOCATION,
				toLocationId: destination.id,
				toEmployeeId: null,
				targetLocationId: destination.id,
				initiatedById: auth.employeeId,
				remarks: normalizeRemarks(input.remarks),
				expiresAt: null,
			});

			const markedInTransit = await markVehicleInTransitForLogistics(tx, {
				vehicleId: vehicle.id,
				fromLocationId: sourceLocationId,
			});
			if (!markedInTransit) {
				throw new HttpError(StatusCode.CONFLICT, 'Vehicle custody changed concurrently');
			}

			await createVehicleStatusHistory(tx, {
				vehicleId: vehicle.id,
				handoverId: handover.id,
				fromStatus: vehicle.status,
				toStatus: VehicleStatus.IN_TRANSIT,
				changedById: auth.employeeId,
				changedAt: now,
			});

			return handover;
		});
	} catch (error) {
		rethrowWriteError(error, 'A pending handover already exists for this vehicle');
	}
}

export async function dropoffHandoverService(
	database: DatabaseService,
	auth: AuthContext,
	input: DropoffHandoverBody,
): Promise<HandoverRecord> {
	const actorRole = requireRole(auth);
	if (actorRole !== EmployeeRole.RUNNER) {
		throw new HttpError(
			StatusCode.FORBIDDEN,
			'Only the assigned runner can initiate a location dropoff',
		);
	}

	try {
		return await database.client.$transaction(async (tx) => {
			const now = new Date();
			const vehicle = await findRunnerCustodyVehicle(tx, auth.employeeId);

			if (!vehicle) {
				throw new HttpError(StatusCode.CONFLICT, 'No vehicle is currently in your custody');
			}
			if (vehicle.status === VehicleStatus.SOLD) {
				throw new HttpError(StatusCode.CONFLICT, 'Sold vehicles cannot be transferred');
			}
			if (
				vehicle.currentCustodianId !== auth.employeeId ||
				vehicle.currentLocationId !== null
			) {
				throw new HttpError(StatusCode.CONFLICT, 'Vehicle is not currently held by you');
			}

			const location = await findLocationForHandover(tx, input.locationId);
			if (!location?.isActive) {
				throw new HttpError(
					StatusCode.BAD_REQUEST,
					'Destination location not found or inactive',
				);
			}
			deriveVehicleStatusForLocationType(location.type);

			// The destination was fixed when dispatch was initiated; the runner must
			// scan that exact location QR at arrival.
			const pickup = await findLatestAcceptedPickup(tx, vehicle.id, auth.employeeId);
			if (!pickup?.targetLocationId) {
				throw new HttpError(
					StatusCode.CONFLICT,
					'No assigned delivery destination found for this vehicle',
				);
			}
			if (pickup.targetLocationId !== location.id) {
				throw new HttpError(
					StatusCode.BAD_REQUEST,
					'Scanned location does not match the assigned destination',
				);
			}

			await expireStaleHandoversForVehicle(tx, vehicle.id, now);

			return createHandoverRecord(tx, {
				vehicleId: vehicle.id,
				medium: HandoverMedium.RUNNER,
				logisticServiceVehicleNumber: null,
				fromType: CustodyType.EMPLOYEE,
				fromLocationId: null,
				fromEmployeeId: auth.employeeId,
				toType: CustodyType.LOCATION,
				toLocationId: location.id,
				toEmployeeId: null,
				targetLocationId: location.id,
				initiatedById: auth.employeeId,
				remarks: null,
				expiresAt: getHandoverExpiry(now),
			});
		});
	} catch (error) {
		rethrowWriteError(error, 'A pending handover already exists for this vehicle');
	}
}

type AcceptTransactionResult =
	| { outcome: 'EXPIRED' }
	| { outcome: 'ACCEPTED'; handover: HandoverRecord };

export async function acceptHandoverService(
	database: DatabaseService,
	auth: AuthContext,
	input: AcceptHandoverBody,
): Promise<HandoverRecord> {
	const actorRole = requireRole(auth);

	let result: AcceptTransactionResult;
	try {
		result = await database.client.$transaction(async (tx) => {
			const now = new Date();
			const vehicle = await findVehicleForHandover(tx, input.vehicleId);

			if (!vehicle) {
				throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
			}
			if (vehicle.status === VehicleStatus.SOLD) {
				throw new HttpError(StatusCode.CONFLICT, 'Sold vehicles cannot be transferred');
			}

			const pending = await findPendingHandoverForVehicle(tx, vehicle.id);
			if (!pending) {
				throw new HttpError(
					StatusCode.CONFLICT,
					'No pending handover exists for this vehicle',
				);
			}

			// Authorization is checked before timeout handling so unrelated users learn nothing.
			assertCanAcceptHandover(actorRole, auth, pending);
			assertWorkflowMatchesTarget(pending);

			if (pending.expiresAt !== null && pending.expiresAt.getTime() <= now.getTime()) {
				// Return (not throw) after committing EXPIRED so the timeout is persisted.
				await markHandoverExpired(tx, pending.id, now);
				return { outcome: 'EXPIRED' };
			}

			assertVehicleMatchesSource(vehicle, pending);

			let nextStatus: VehicleStatus;
			if (pending.toType === CustodyType.EMPLOYEE) {
				const heldVehicle = await findRunnerCustodyVehicle(tx, auth.employeeId);
				if (heldVehicle && heldVehicle.id !== vehicle.id) {
					throw new HttpError(
						StatusCode.CONFLICT,
						'Runner already has a vehicle in custody',
					);
				}
				nextStatus = VehicleStatus.IN_TRANSIT;
			} else {
				if (!pending.toLocationId) {
					throw new HttpError(StatusCode.CONFLICT, 'Handover destination is missing');
				}
				const destination = await findLocationForHandover(tx, pending.toLocationId);
				if (!destination?.isActive) {
					throw new HttpError(
						StatusCode.CONFLICT,
						'Destination location is no longer active',
					);
				}
				nextStatus = deriveVehicleStatusForLocationType(destination.type);
			}

			const claimed = await claimHandoverForAcceptance(tx, pending.id, auth.employeeId, now);
			if (!claimed) {
				throw new HttpError(StatusCode.CONFLICT, 'Handover is no longer pending');
			}

			const updatedVehicle = await updateVehicleCustodyForAcceptance(tx, {
				vehicleId: vehicle.id,
				fromType: pending.fromType,
				fromLocationId: pending.fromLocationId,
				fromEmployeeId: pending.fromEmployeeId,
				toType: pending.toType,
				toLocationId: pending.toLocationId,
				toEmployeeId: pending.toEmployeeId,
				nextStatus,
			});
			if (!updatedVehicle) {
				throw new HttpError(StatusCode.CONFLICT, 'Vehicle custody changed concurrently');
			}

			// Durable custody history is written in the same transaction as state changes.
			await createVehicleMovement(tx, {
				vehicleId: vehicle.id,
				handoverId: pending.id,
				medium: pending.medium,
				logisticServiceVehicleNumber: pending.logisticServiceVehicleNumber,
				fromType: pending.fromType,
				fromLocationId: pending.fromLocationId,
				fromEmployeeId: pending.fromEmployeeId,
				toType: pending.toType,
				toLocationId: pending.toLocationId,
				toEmployeeId: pending.toEmployeeId,
				initiatedById: pending.initiatedById,
				acceptedById: auth.employeeId,
				remarks: pending.remarks,
				movedAt: now,
			});
			await createVehicleStatusHistory(tx, {
				vehicleId: vehicle.id,
				handoverId: pending.id,
				fromStatus: vehicle.status,
				toStatus: nextStatus,
				changedById: auth.employeeId,
				changedAt: now,
			});

			return {
				outcome: 'ACCEPTED',
				handover: {
					...pending,
					status: HandoverStatus.ACCEPTED,
					respondedById: auth.employeeId,
					respondedAt: now,
				},
			};
		});
	} catch (error) {
		rethrowWriteError(error, 'Runner already has a vehicle in custody');
	}

	if (result.outcome === 'EXPIRED') {
		throw new HttpError(
			StatusCode.GONE,
			'Handover request has expired. Ask the initiator to start again',
		);
	}

	return result.handover;
}
