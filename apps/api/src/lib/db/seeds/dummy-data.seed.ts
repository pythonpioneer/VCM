import { randomUUID } from 'node:crypto';

import {
	CustodyType,
	type DatabaseClient,
	HandoverMedium,
	HandoverStatus,
	type VehicleHandoverCreateManyInput,
	type VehicleMovementCreateManyInput,
	VehicleStatus,
	type VehicleStatusHistoryCreateManyInput,
} from '@vcm/database/client';
import { HANDOVER_TTL_SECONDS, normalizeRegistrationNumber } from '@vcm/shared/contracts';
import { hashPassword } from '#/lib/auth/password.ts';
import {
	DUMMY_ACCEPTED_HANDOVERS,
	type DummyAcceptedHandoverFixture,
} from './dummy-custody.fixtures.ts';
import { DUMMY_EMPLOYEES, type DummyEmployeeFixture } from './dummy-employees.fixtures.ts';
import { DUMMY_LOCATIONS, type DummyLocationCode } from './dummy-locations.fixtures.ts';
import { DUMMY_VEHICLES, type DummyVehicleFixture } from './dummy-vehicles.fixtures.ts';

const RUNNER_HANDOVER_TTL_MS = HANDOVER_TTL_SECONDS * 1000;

export interface SeedDummyDataOptions {
	password: string;
}

export interface SeedDummyDataResult {
	locations: {
		expected: number;
		inserted: number;
	};
	employees: {
		expected: number;
		inserted: number;
	};
	vehicles: {
		expected: number;
		inserted: number;
	};
}

function resolveLocationId(
	locationCode: DummyLocationCode | undefined,
	locationIdByCode: ReadonlyMap<string, string>,
): string | null {
	if (locationCode === undefined) {
		return null;
	}

	const locationId = locationIdByCode.get(locationCode);
	if (locationId === undefined) {
		throw new Error(`Cannot seed employee: location "${locationCode}" is missing`);
	}

	return locationId;
}

function resolveRequiredLocationId(
	locationCode: DummyLocationCode,
	locationIdByCode: ReadonlyMap<string, string>,
	entityLabel: string,
): string {
	const locationId = locationIdByCode.get(locationCode);
	if (locationId === undefined) {
		throw new Error(`Cannot seed ${entityLabel}: location "${locationCode}" is missing`);
	}
	return locationId;
}

function resolveEmployeeId(
	employeeCode: string,
	employeeIdByCode: ReadonlyMap<string, string>,
	entityLabel: string,
): string {
	const employeeId = employeeIdByCode.get(employeeCode);
	if (employeeId === undefined) {
		throw new Error(`Cannot seed ${entityLabel}: employee "${employeeCode}" is missing`);
	}
	return employeeId;
}

function resolveRegistrationNumber(fixture: DummyVehicleFixture): string {
	const registrationNumber = normalizeRegistrationNumber(fixture.registrationNumber);
	if (registrationNumber === null) {
		throw new Error(
			`Cannot seed vehicle "${fixture.vehicleCode}": registration number "${fixture.registrationNumber}" is invalid`,
		);
	}
	return registrationNumber;
}

function resolveHandoverRemarks(entry: DummyAcceptedHandoverFixture): string | null {
	return 'remarks' in entry && typeof entry.remarks === 'string' ? entry.remarks : null;
}

function resolveHandoverDestination(
	entry: DummyAcceptedHandoverFixture,
	locationIdByCode: ReadonlyMap<string, string>,
	employeeIdByCode: ReadonlyMap<string, string>,
): { toLocationId: string | null; toEmployeeId: string | null } {
	const label = `handover for vehicle "${entry.vehicleCode}"`;
	if (entry.toType === CustodyType.LOCATION) {
		return {
			toLocationId: resolveRequiredLocationId(entry.toLocationCode, locationIdByCode, label),
			toEmployeeId: null,
		};
	}
	return {
		toLocationId: null,
		toEmployeeId: resolveEmployeeId(entry.toEmployeeCode, employeeIdByCode, label),
	};
}

/**
 * Seeds deterministic dummy locations, employees, and vehicles. Idempotent: existing rows
 * are matched by unique code and never updated, so reruns and concurrent
 * startups cannot duplicate records or overwrite manual edits.
 */
export async function seedDummyData(
	client: DatabaseClient,
	options: SeedDummyDataOptions,
): Promise<SeedDummyDataResult> {
	if (options.password.length === 0) {
		throw new Error('Dummy data seed requires a non-empty password');
	}

	const vehicleFixtureCodes = new Set(DUMMY_VEHICLES.map((vehicle) => vehicle.vehicleCode));
	for (const entry of DUMMY_ACCEPTED_HANDOVERS) {
		if (!vehicleFixtureCodes.has(entry.vehicleCode)) {
			throw new Error(
				`Cannot seed custody history: vehicle "${entry.vehicleCode}" is not in DUMMY_VEHICLES`,
			);
		}
	}

	// Hash before opening the transaction so CPU-bound Argon2 work never holds
	// database locks. Only missing employees are hashed, keeping restarts cheap.
	const existingEmployees = await client.employee.findMany({
		where: { employeeCode: { in: DUMMY_EMPLOYEES.map((employee) => employee.employeeCode) } },
		select: { employeeCode: true },
	});
	const existingEmployeeCodes = new Set(
		existingEmployees.map((employee) => employee.employeeCode),
	);

	const preparedEmployees: { fixture: DummyEmployeeFixture; passwordHash: string }[] = [];
	for (const fixture of DUMMY_EMPLOYEES) {
		if (existingEmployeeCodes.has(fixture.employeeCode)) {
			continue;
		}
		// Sequential hashing caps memory: each Argon2id derivation reserves ~19 MiB.
		// biome-ignore lint/performance/noAwaitInLoops: hashing in parallel would multiply Argon2 memory use by the number of fixtures.
		const passwordHash = await hashPassword(options.password);
		preparedEmployees.push({ fixture, passwordHash });
	}

	const existingVehicles = await client.vehicle.findMany({
		where: { vehicleCode: { in: DUMMY_VEHICLES.map((vehicle) => vehicle.vehicleCode) } },
		select: { vehicleCode: true },
	});
	const existingVehicleCodes = new Set(existingVehicles.map((vehicle) => vehicle.vehicleCode));
	const missingVehicles: DummyVehicleFixture[] = DUMMY_VEHICLES.filter(
		(vehicle) => !existingVehicleCodes.has(vehicle.vehicleCode),
	);

	return client.$transaction(async (tx) => {
		const locationResult = await tx.location.createMany({
			data: DUMMY_LOCATIONS.map((location) => ({
				id: randomUUID(),
				code: location.code,
				name: location.name,
				type: location.type,
			})),
			skipDuplicates: true,
		});

		const seededLocations = await tx.location.findMany({
			where: { code: { in: DUMMY_LOCATIONS.map((location) => location.code) } },
			select: { id: true, code: true },
		});
		const locationIdByCode = new Map(
			seededLocations.map((location) => [location.code, location.id]),
		);

		const employeeData = preparedEmployees.map(({ fixture, passwordHash }) => ({
			id: randomUUID(),
			employeeCode: fixture.employeeCode,
			name: fixture.name,
			email: fixture.email,
			passwordHash,
			role: fixture.role,
			locationId: resolveLocationId(fixture.locationCode, locationIdByCode),
			isActive: true,
		}));

		const employeeResult =
			employeeData.length > 0
				? await tx.employee.createMany({ data: employeeData, skipDuplicates: true })
				: { count: 0 };

		const seededEmployees = await tx.employee.findMany({
			where: {
				employeeCode: { in: DUMMY_EMPLOYEES.map((employee) => employee.employeeCode) },
			},
			select: { id: true, employeeCode: true },
		});
		const employeeIdByCode = new Map(
			seededEmployees.map((employee) => [employee.employeeCode, employee.id]),
		);

		const vehicleData = missingVehicles.map((fixture) => ({
			id: randomUUID(),
			vehicleCode: fixture.vehicleCode,
			chassisNumber: fixture.chassisNumber,
			engineNumber: fixture.engineNumber,
			registrationNumber: resolveRegistrationNumber(fixture),
			brand: fixture.brand,
			model: fixture.model,
			variant: fixture.variant,
			color: fixture.color,
			status: fixture.status,
			procurementLocationId: resolveRequiredLocationId(
				fixture.procurementLocationCode,
				locationIdByCode,
				`vehicle "${fixture.vehicleCode}"`,
			),
			registeredById: resolveEmployeeId(
				fixture.registeredByEmployeeCode,
				employeeIdByCode,
				`vehicle "${fixture.vehicleCode}"`,
			),
			currentLocationId:
				fixture.currentLocationCode === undefined
					? null
					: resolveRequiredLocationId(
							fixture.currentLocationCode,
							locationIdByCode,
							`vehicle "${fixture.vehicleCode}" current location`,
						),
			currentCustodianId:
				fixture.currentCustodianEmployeeCode === undefined
					? null
					: resolveEmployeeId(
							fixture.currentCustodianEmployeeCode,
							employeeIdByCode,
							`vehicle "${fixture.vehicleCode}" current custodian`,
						),
		}));

		const vehicleResult =
			vehicleData.length > 0
				? await tx.vehicle.createMany({ data: vehicleData, skipDuplicates: true })
				: { count: 0 };

		const vehicleIdByCode = new Map(
			vehicleData.map((vehicle) => [vehicle.vehicleCode, vehicle.id]),
		);
		const handoverData: VehicleHandoverCreateManyInput[] = [];
		const movementData: VehicleMovementCreateManyInput[] = [];
		const statusHistoryData: VehicleStatusHistoryCreateManyInput[] = [];

		for (const entry of DUMMY_ACCEPTED_HANDOVERS) {
			const vehicleId = vehicleIdByCode.get(entry.vehicleCode);
			// Existing vehicles may have been edited manually; leave their history untouched.
			if (vehicleId === undefined) {
				continue;
			}

			const label = `handover for vehicle "${entry.vehicleCode}"`;
			const createdAt = new Date(entry.createdAt);
			const respondedAt = new Date(entry.respondedAt);
			if (
				Number.isNaN(createdAt.getTime()) ||
				Number.isNaN(respondedAt.getTime()) ||
				respondedAt < createdAt
			) {
				throw new Error(`Cannot seed ${label}: timestamps are invalid`);
			}

			const fromLocationId = resolveRequiredLocationId(
				entry.fromLocationCode,
				locationIdByCode,
				label,
			);
			const destination = resolveHandoverDestination(
				entry,
				locationIdByCode,
				employeeIdByCode,
			);
			const targetLocationId = resolveRequiredLocationId(
				entry.targetLocationCode,
				locationIdByCode,
				label,
			);
			const initiatedById = resolveEmployeeId(
				entry.initiatedByEmployeeCode,
				employeeIdByCode,
				label,
			);
			const respondedById = resolveEmployeeId(
				entry.respondedByEmployeeCode,
				employeeIdByCode,
				label,
			);
			const logisticServiceVehicleNumber =
				entry.medium === HandoverMedium.LOGISTIC_SERVICE
					? entry.logisticServiceVehicleNumber
					: null;
			const expiresAt =
				entry.medium === HandoverMedium.RUNNER
					? new Date(createdAt.getTime() + RUNNER_HANDOVER_TTL_MS)
					: null;
			const remarks = resolveHandoverRemarks(entry);
			const handoverId = randomUUID();

			handoverData.push({
				id: handoverId,
				vehicleId,
				medium: entry.medium,
				logisticServiceVehicleNumber,
				fromType: CustodyType.LOCATION,
				fromLocationId,
				fromEmployeeId: null,
				toType: entry.toType,
				toLocationId: destination.toLocationId,
				toEmployeeId: destination.toEmployeeId,
				targetLocationId,
				initiatedById,
				respondedById,
				status: HandoverStatus.ACCEPTED,
				remarks,
				createdAt,
				respondedAt,
				expiresAt,
			});
			movementData.push({
				id: randomUUID(),
				vehicleId,
				handoverId,
				medium: entry.medium,
				logisticServiceVehicleNumber,
				fromType: CustodyType.LOCATION,
				fromLocationId,
				fromEmployeeId: null,
				toType: entry.toType,
				toLocationId: destination.toLocationId,
				toEmployeeId: destination.toEmployeeId,
				initiatedById,
				acceptedById: respondedById,
				remarks,
				movedAt: respondedAt,
			});
			if (entry.medium === HandoverMedium.LOGISTIC_SERVICE) {
				// Logistics dispatch marks the vehicle in transit immediately; acceptance
				// at the destination applies the destination-derived final status.
				statusHistoryData.push({
					id: randomUUID(),
					vehicleId,
					handoverId,
					fromStatus: entry.fromStatus,
					toStatus: VehicleStatus.IN_TRANSIT,
					changedById: initiatedById,
					changedAt: createdAt,
				});
				statusHistoryData.push({
					id: randomUUID(),
					vehicleId,
					handoverId,
					fromStatus: VehicleStatus.IN_TRANSIT,
					toStatus: entry.toStatus,
					changedById: respondedById,
					changedAt: respondedAt,
				});
			} else {
				// Runner acceptance itself moves the vehicle into transit.
				statusHistoryData.push({
					id: randomUUID(),
					vehicleId,
					handoverId,
					fromStatus: entry.fromStatus,
					toStatus: entry.toStatus,
					changedById: respondedById,
					changedAt: respondedAt,
				});
			}
		}

		if (handoverData.length > 0) {
			await tx.vehicleHandover.createMany({ data: handoverData, skipDuplicates: true });
			await tx.vehicleMovement.createMany({ data: movementData, skipDuplicates: true });
			await tx.vehicleStatusHistory.createMany({
				data: statusHistoryData,
				skipDuplicates: true,
			});
		}

		return {
			locations: {
				expected: DUMMY_LOCATIONS.length,
				inserted: locationResult.count,
			},
			employees: {
				expected: DUMMY_EMPLOYEES.length,
				inserted: employeeResult.count,
			},
			vehicles: {
				expected: DUMMY_VEHICLES.length,
				inserted: vehicleResult.count,
			},
		};
	});
}
