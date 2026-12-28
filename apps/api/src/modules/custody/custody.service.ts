import { CustodyType, EmployeeRole, LocationType, VehicleStatus } from '@vcm/database/client';

import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { AuthContext } from '#/types/fastify.ts';

import {
	createHandoverRecord,
	findEmployeeForHandover,
	findLocationForHandover,
	findVehicleForHandover,
} from './custody.repo.ts';

import type { CreateHandoverBody } from './custody.schema.ts';

const LOCATION_EMPLOYEE_ROLES = [
	EmployeeRole.WAREHOUSE_EMPLOYEE,
	EmployeeRole.WORKSHOP_EMPLOYEE,
	EmployeeRole.SHOWROOM_EMPLOYEE,
] as const;

function normalizeRemarks(remarks: string | undefined): string | null {
	const normalized = remarks?.trim();
	return normalized ? normalized : null;
}

function assertCanInitiateHandover(
	auth: AuthContext,
	vehicle: {
		currentLocationId: string | null;
		currentCustodianId: string | null;
	},
): void {
	const role = auth.role;

	if (!role) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	// Administrators and operations managers have global transfer access.
	if (role === EmployeeRole.ADMIN || role === EmployeeRole.OPERATIONS_MANAGER) {
		return;
	}

	// A runner can transfer only vehicles currently assigned to them.
	if (role === EmployeeRole.RUNNER) {
		if (vehicle.currentCustodianId !== auth.employeeId) {
			throw new HttpError(
				StatusCode.FORBIDDEN,
				'You are not the current custodian of this vehicle',
			);
		}

		return;
	}

	// Location employees can transfer vehicles belonging to their location.
	if (LOCATION_EMPLOYEE_ROLES.includes(role as (typeof LOCATION_EMPLOYEE_ROLES)[number])) {
		if (!auth.locationId || vehicle.currentLocationId !== auth.locationId) {
			throw new HttpError(
				StatusCode.FORBIDDEN,
				'Vehicle does not belong to your assigned location',
			);
		}

		return;
	}

	throw new HttpError(StatusCode.FORBIDDEN, 'You are not allowed to initiate vehicle handovers');
}

function getSourceCustody(vehicle: {
	currentLocationId: string | null;
	currentCustodianId: string | null;
}) {
	const { currentLocationId, currentCustodianId } = vehicle;

	if (currentLocationId && !currentCustodianId) {
		return {
			fromType: CustodyType.LOCATION,
			fromLocationId: currentLocationId,
			fromEmployeeId: null,
		};
	}

	if (currentCustodianId && !currentLocationId) {
		return {
			fromType: CustodyType.EMPLOYEE,
			fromLocationId: null,
			fromEmployeeId: currentCustodianId,
		};
	}

	// The DB CHECK should prevent this, but keep a defensive domain guard.
	throw new HttpError(
		StatusCode.CONFLICT,
		'Vehicle does not have a valid current custody assignment',
	);
}

/**
 * Derives the vehicle status that will be applied on handover acceptance.
 * Status is intentionally not mutated at initiation; acceptance owns the
 * atomic custody+status transition.
 */
export function deriveVehicleStatusForAcceptedHandover(
	destination: { toType: 'EMPLOYEE' } | { toType: 'LOCATION'; locationType: LocationType },
): VehicleStatus {
	// Runner has the vehcile custody
	if (destination.toType === 'EMPLOYEE') {
		return VehicleStatus.IN_TRANSIT;
	}

	switch (destination.locationType) {
		case LocationType.PROCUREMENT_POINT:
			return VehicleStatus.PROCURED;
		case LocationType.WORKSHOP:
			return VehicleStatus.UNDER_REPAIR;
		case LocationType.WAREHOUSE:
		case LocationType.YARD:
		case LocationType.STORE:
			return VehicleStatus.IN_INVENTORY;
		case LocationType.CUSTOMER:
			// Customer handoff is a sales operation; custody transfer must not sell.
			throw new HttpError(
				StatusCode.BAD_REQUEST,
				'Customer transfers must use the sales workflow',
			);
		default: {
			const exhaustive: never = destination.locationType;
			throw new Error(`Unsupported location type: ${exhaustive}`);
		}
	}
}

export async function createHandoverService(
	database: DatabaseService,
	auth: AuthContext,
	input: CreateHandoverBody,
) {
	const vehicle = await findVehicleForHandover(database, input.vehicleId);

	if (!vehicle) {
		throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
	}

	if (vehicle.status === 'SOLD') {
		throw new HttpError(StatusCode.CONFLICT, 'Sold vehicles cannot be transferred');
	}

	assertCanInitiateHandover(auth, vehicle);

	// Source is derived from the persisted vehicle custody, never from client input.
	const source = getSourceCustody(vehicle);

	if (input.toType === 'LOCATION') {
		const location = await findLocationForHandover(database, input.toLocationId);

		if (!location?.isActive) {
			throw new HttpError(
				StatusCode.BAD_REQUEST,
				'Destination location not found or inactive',
			);
		}

		const locationType = location.type as LocationType;
		// Validate destination/status mapping now so invalid workflows fail early.
		deriveVehicleStatusForAcceptedHandover({ toType: 'LOCATION', locationType });

		if (source.fromType === CustodyType.LOCATION && source.fromLocationId === location.id) {
			throw new HttpError(StatusCode.BAD_REQUEST, 'Vehicle is already at this location');
		}

		// Pending handover records intent only; vehicle custody/status remains unchanged.
		return createHandoverRecord(database, {
			vehicleId: vehicle.id,
			...source,
			toType: CustodyType.LOCATION,
			toLocationId: location.id,
			toEmployeeId: null,
			initiatedById: auth.employeeId,
			remarks: normalizeRemarks(input.remarks),
		});
	}

	const employee = await findEmployeeForHandover(database, input.toEmployeeId);

	if (!employee?.isActive) {
		throw new HttpError(StatusCode.BAD_REQUEST, 'Destination employee not found or inactive');
	}

	if (employee.role !== EmployeeRole.RUNNER) {
		throw new HttpError(
			StatusCode.BAD_REQUEST,
			'Only runners can receive individual vehicle custody',
		);
	}

	deriveVehicleStatusForAcceptedHandover({ toType: 'EMPLOYEE' });

	if (source.fromType === CustodyType.EMPLOYEE && source.fromEmployeeId === employee.id) {
		throw new HttpError(StatusCode.BAD_REQUEST, 'Vehicle is already assigned to this runner');
	}

	// Pending handover records intent only; vehicle custody/status remains unchanged.
	return createHandoverRecord(database, {
		vehicleId: vehicle.id,
		...source,
		toType: CustodyType.EMPLOYEE,
		toLocationId: null,
		toEmployeeId: employee.id,
		initiatedById: auth.employeeId,
		remarks: normalizeRemarks(input.remarks),
	});
}
