import type {
	CustodyType,
	DatabaseClient,
	EmployeeCreateManyInput,
	EmployeeRole,
	HandoverMedium,
	HandoverStatus,
	LocationCreateManyInput,
	LocationType,
	VehicleCreateManyInput,
	VehicleStatus,
} from '@vcm/database/client';
import {
	CustodyType as CustodyTypeEnum,
	EmployeeRole as EmployeeRoleEnum,
	HandoverMedium as HandoverMediumEnum,
	HandoverStatus as HandoverStatusEnum,
	VehicleStatus as VehicleStatusEnum,
} from '@vcm/database/client';
import { HANDOVER_TTL_SECONDS } from '@vcm/shared/contracts';
import { describe, expect, it } from 'vitest';
import { verifyPassword } from '#/lib/auth/password.ts';
import { DUMMY_ACCEPTED_HANDOVERS } from '../dummy-custody.fixtures.ts';
import { seedDummyData } from '../dummy-data.seed.ts';
import { DUMMY_EMPLOYEES } from '../dummy-employees.fixtures.ts';
import { DUMMY_LOCATIONS } from '../dummy-locations.fixtures.ts';
import { DUMMY_VEHICLES } from '../dummy-vehicles.fixtures.ts';

const ARGON2ID_HASH_PREFIX = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/;

interface StoredLocation {
	id: string;
	code: string;
	name: string;
	type: LocationType;
}

interface StoredEmployee {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	passwordHash: string;
	role: EmployeeRole;
	locationId?: string;
	isActive: boolean;
}

interface StoredVehicle {
	id: string;
	vehicleCode: string;
	chassisNumber: string;
	engineNumber?: string | null;
	registrationNumber?: string | null;
	brand: string;
	model: string;
	variant?: string | null;
	color?: string | null;
	status: VehicleStatus;
	procurementLocationId: string;
	registeredById: string;
	currentLocationId?: string | null;
	currentCustodianId?: string | null;
}

interface NewHandoverInput {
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
	targetLocationId: string;
	initiatedById: string;
	respondedById: string;
	status: HandoverStatus;
	remarks: string | null;
	createdAt: Date;
	respondedAt: Date;
	expiresAt: Date | null;
}

interface StoredHandover extends NewHandoverInput {}

interface NewMovementInput {
	id: string;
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

interface StoredMovement extends NewMovementInput {}

interface NewStatusHistoryInput {
	id: string;
	vehicleId: string;
	handoverId: string;
	fromStatus: VehicleStatus;
	toStatus: VehicleStatus;
	changedById: string;
	changedAt: Date;
}

interface StoredStatusHistory extends NewStatusHistoryInput {}

interface FakeSeedClient {
	locations: StoredLocation[];
	employees: StoredEmployee[];
	vehicles: StoredVehicle[];
	handovers: StoredHandover[];
	movements: StoredMovement[];
	statusHistory: StoredStatusHistory[];
	location: {
		createMany(input: {
			data: LocationCreateManyInput[];
			skipDuplicates?: boolean;
		}): Promise<{ count: number }>;
		findMany(input: {
			where?: { code?: { in?: string[] } };
		}): Promise<{ id: string; code: string }[]>;
	};
	employee: {
		createMany(input: {
			data: EmployeeCreateManyInput[];
			skipDuplicates?: boolean;
		}): Promise<{ count: number }>;
		findMany(input: {
			where?: { employeeCode?: { in?: string[] } };
		}): Promise<{ employeeCode: string; id?: string }[]>;
	};
	vehicle: {
		createMany(input: {
			data: VehicleCreateManyInput[];
			skipDuplicates?: boolean;
		}): Promise<{ count: number }>;
		findMany(input: {
			where?: { vehicleCode?: { in?: string[] } };
		}): Promise<{ vehicleCode: string }[]>;
	};
	vehicleHandover: {
		createMany(input: {
			data: NewHandoverInput[];
			skipDuplicates?: boolean;
		}): Promise<{ count: number }>;
	};
	vehicleMovement: {
		createMany(input: {
			data: NewMovementInput[];
			skipDuplicates?: boolean;
		}): Promise<{ count: number }>;
	};
	vehicleStatusHistory: {
		createMany(input: {
			data: NewStatusHistoryInput[];
			skipDuplicates?: boolean;
		}): Promise<{ count: number }>;
	};
	$transaction<T>(callback: (tx: FakeSeedClient) => Promise<T>): Promise<T>;
}

function createFakeSeedClient(): FakeSeedClient {
	const locations: StoredLocation[] = [];
	const employees: StoredEmployee[] = [];
	const vehicles: StoredVehicle[] = [];
	const handovers: StoredHandover[] = [];
	const movements: StoredMovement[] = [];
	const statusHistory: StoredStatusHistory[] = [];

	const fake: FakeSeedClient = {
		locations,
		employees,
		vehicles,
		handovers,
		movements,
		statusHistory,
		location: {
			async createMany({ data, skipDuplicates }) {
				let count = 0;
				for (const item of data) {
					if (
						skipDuplicates &&
						locations.some((location) => location.code === item.code)
					) {
						continue;
					}
					locations.push({
						id: item.id ?? '',
						code: item.code,
						name: item.name,
						type: item.type,
					});
					count += 1;
				}
				return { count };
			},
			async findMany({ where }) {
				const codes = where?.code?.in;
				return locations
					.filter((location) => codes === undefined || codes.includes(location.code))
					.map((location) => ({ id: location.id, code: location.code }));
			},
		},
		employee: {
			async createMany({ data, skipDuplicates }) {
				let count = 0;
				for (const item of data) {
					const conflicts = employees.some(
						(employee) =>
							employee.employeeCode === item.employeeCode ||
							employee.email === item.email ||
							employee.id === item.id,
					);
					if (skipDuplicates && conflicts) {
						continue;
					}
					employees.push({
						id: item.id ?? '',
						employeeCode: item.employeeCode,
						name: item.name,
						email: item.email,
						passwordHash: item.passwordHash,
						// Prisma makes role optional when schema provides a default; mirror schema default.
						role: item.role ?? EmployeeRoleEnum.VIEWER,
						locationId: item.locationId ?? undefined,
						isActive: item.isActive ?? true,
					});
					count += 1;
				}
				return { count };
			},
			async findMany({ where }) {
				const codes = where?.employeeCode?.in;
				return employees
					.filter(
						(employee) => codes === undefined || codes.includes(employee.employeeCode),
					)
					.map((employee) => ({ employeeCode: employee.employeeCode, id: employee.id }));
			},
		},
		vehicle: {
			async createMany({ data, skipDuplicates }) {
				let count = 0;
				for (const item of data) {
					const conflicts = vehicles.some(
						(vehicle) =>
							vehicle.vehicleCode === item.vehicleCode ||
							vehicle.chassisNumber === item.chassisNumber ||
							vehicle.engineNumber === item.engineNumber ||
							vehicle.registrationNumber === item.registrationNumber ||
							vehicle.id === item.id,
					);
					if (skipDuplicates && conflicts) {
						continue;
					}
					vehicles.push({
						id: item.id ?? '',
						vehicleCode: item.vehicleCode,
						chassisNumber: item.chassisNumber,
						engineNumber: item.engineNumber ?? null,
						registrationNumber: item.registrationNumber ?? null,
						brand: item.brand,
						model: item.model,
						variant: item.variant ?? null,
						color: item.color ?? null,
						status: item.status ?? ('PROCURED' as VehicleStatus),
						procurementLocationId: item.procurementLocationId,
						registeredById: item.registeredById,
						currentLocationId: item.currentLocationId ?? null,
						currentCustodianId: item.currentCustodianId ?? null,
					});
					count += 1;
				}
				return { count };
			},
			async findMany({ where }) {
				const codes = where?.vehicleCode?.in;
				return vehicles
					.filter((vehicle) => codes === undefined || codes.includes(vehicle.vehicleCode))
					.map((vehicle) => ({ vehicleCode: vehicle.vehicleCode }));
			},
		},
		vehicleHandover: {
			async createMany({ data, skipDuplicates }) {
				let count = 0;
				for (const item of data) {
					if (skipDuplicates && handovers.some((row) => row.id === item.id)) {
						continue;
					}
					handovers.push({ ...item });
					count += 1;
				}
				return { count };
			},
		},
		vehicleMovement: {
			async createMany({ data, skipDuplicates }) {
				let count = 0;
				for (const item of data) {
					if (skipDuplicates && movements.some((row) => row.id === item.id)) {
						continue;
					}
					movements.push({ ...item });
					count += 1;
				}
				return { count };
			},
		},
		vehicleStatusHistory: {
			async createMany({ data, skipDuplicates }) {
				let count = 0;
				for (const item of data) {
					if (skipDuplicates && statusHistory.some((row) => row.id === item.id)) {
						continue;
					}
					statusHistory.push({ ...item });
					count += 1;
				}
				return { count };
			},
		},
		async $transaction<T>(callback: (tx: FakeSeedClient) => Promise<T>): Promise<T> {
			return callback(fake);
		},
	};

	return fake;
}

function toDatabaseClient(fake: FakeSeedClient): DatabaseClient {
	return fake as unknown as DatabaseClient;
}

describe('seedDummyData', () => {
	const password = 'test-only-password-123';

	it('seeds locations, employees, and vehicles with hashed passwords and mapped ids', async () => {
		const fake = createFakeSeedClient();

		const result = await seedDummyData(toDatabaseClient(fake), { password });

		expect(result).toEqual({
			locations: { expected: 7, inserted: 7 },
			employees: { expected: 25, inserted: 25 },
			vehicles: { expected: 10, inserted: 10 },
		});
		expect(fake.locations).toHaveLength(DUMMY_LOCATIONS.length);
		expect(fake.employees).toHaveLength(DUMMY_EMPLOYEES.length);
		expect(fake.vehicles).toHaveLength(DUMMY_VEHICLES.length);
		const expectedStatusHistoryCount = DUMMY_ACCEPTED_HANDOVERS.reduce(
			(count, entry) =>
				count + (entry.medium === HandoverMediumEnum.LOGISTIC_SERVICE ? 2 : 1),
			0,
		);
		expect(fake.handovers).toHaveLength(DUMMY_ACCEPTED_HANDOVERS.length);
		expect(fake.movements).toHaveLength(DUMMY_ACCEPTED_HANDOVERS.length);
		expect(fake.statusHistory).toHaveLength(expectedStatusHistoryCount);

		const locationIdByCode = new Map(
			fake.locations.map((location) => [location.code, location.id]),
		);
		const employeeByCode = new Map(
			fake.employees.map((employee) => [employee.employeeCode, employee]),
		);
		const vehicleByCode = new Map(
			fake.vehicles.map((vehicle) => [vehicle.vehicleCode, vehicle]),
		);

		for (const fixture of DUMMY_EMPLOYEES) {
			const stored = employeeByCode.get(fixture.employeeCode);
			expect(stored, fixture.employeeCode).toBeDefined();
			expect(stored?.role, fixture.employeeCode).toBe(fixture.role);
			expect(stored?.email, fixture.employeeCode).toBe(fixture.email);
			expect(stored?.isActive, fixture.employeeCode).toBe(true);

			const expectedLocationId =
				fixture.locationCode === undefined
					? undefined
					: locationIdByCode.get(fixture.locationCode);
			expect(stored?.locationId, fixture.employeeCode).toBe(expectedLocationId);
		}

		for (const fixture of DUMMY_VEHICLES) {
			const stored = vehicleByCode.get(fixture.vehicleCode);
			expect(stored, fixture.vehicleCode).toBeDefined();
			expect(stored?.procurementLocationId).toBe(
				locationIdByCode.get(fixture.procurementLocationCode),
			);
			expect(stored?.registeredById).toBe(
				employeeByCode.get(fixture.registeredByEmployeeCode)?.id,
			);
			const currentLocationCode = fixture.currentLocationCode;
			const currentCustodianEmployeeCode = fixture.currentCustodianEmployeeCode;
			const expectedCurrentLocationId =
				currentLocationCode === undefined
					? null
					: (locationIdByCode.get(currentLocationCode) ?? null);
			const expectedCurrentCustodianId =
				currentCustodianEmployeeCode === undefined
					? null
					: (employeeByCode.get(currentCustodianEmployeeCode)?.id ?? null);
			expect(stored?.currentLocationId).toBe(expectedCurrentLocationId);
			expect(stored?.currentCustodianId).toBe(expectedCurrentCustodianId);
			expect(stored?.brand).toBe(fixture.brand);
			expect(stored?.model).toBe(fixture.model);
			expect(stored?.status).toBe(fixture.status);

			// Custody invariant: never both a location and an employee custodian.
			const hasLocation = stored?.currentLocationId !== null;
			const hasCustodian = stored?.currentCustodianId !== null;
			expect(hasLocation && hasCustodian, `${fixture.vehicleCode} has both custodians`).toBe(
				false,
			);
			// Only active RUNNER employees may be vehicle custodians.
			if (stored?.currentCustodianId) {
				const custodian = fake.employees.find((e) => e.id === stored.currentCustodianId);
				expect(custodian?.role, `${fixture.vehicleCode} custodian role`).toBe(
					EmployeeRoleEnum.RUNNER,
				);
				expect(custodian?.isActive, `${fixture.vehicleCode} custodian active`).toBe(true);
			}
		}

		for (const fixture of DUMMY_ACCEPTED_HANDOVERS) {
			const vehicle = vehicleByCode.get(fixture.vehicleCode);
			expect(vehicle, fixture.vehicleCode).toBeDefined();
			if (vehicle === undefined) continue;

			const handover = fake.handovers.find((row) => row.vehicleId === vehicle.id);
			expect(handover, `${fixture.vehicleCode} handover`).toBeDefined();
			if (handover === undefined) continue;

			expect(handover.status).toBe(HandoverStatusEnum.ACCEPTED);
			expect(handover.medium).toBe(fixture.medium);
			expect(handover.fromType).toBe(CustodyTypeEnum.LOCATION);
			expect(handover.fromLocationId).toBe(locationIdByCode.get(fixture.fromLocationCode));
			expect(handover.fromEmployeeId).toBeNull();
			expect(handover.toType).toBe(fixture.toType);
			expect(handover.targetLocationId).toBe(
				locationIdByCode.get(fixture.targetLocationCode),
			);
			expect(handover.initiatedById).toBe(
				employeeByCode.get(fixture.initiatedByEmployeeCode)?.id,
			);
			expect(handover.respondedById).toBe(
				employeeByCode.get(fixture.respondedByEmployeeCode)?.id,
			);
			expect(handover.createdAt.toISOString()).toBe(fixture.createdAt);
			expect(handover.respondedAt.toISOString()).toBe(fixture.respondedAt);
			if (fixture.medium === HandoverMediumEnum.RUNNER) {
				expect(handover.toLocationId).toBeNull();
				expect(handover.toEmployeeId).toBe(employeeByCode.get(fixture.toEmployeeCode)?.id);
				expect(handover.logisticServiceVehicleNumber).toBeNull();
				expect(handover.expiresAt?.toISOString()).toBe(
					new Date(
						Date.parse(fixture.createdAt) + HANDOVER_TTL_SECONDS * 1000,
					).toISOString(),
				);
			} else {
				expect(handover.toLocationId).toBe(locationIdByCode.get(fixture.toLocationCode));
				expect(handover.toEmployeeId).toBeNull();
				expect(handover.logisticServiceVehicleNumber).toBe(
					fixture.logisticServiceVehicleNumber,
				);
				expect(handover.expiresAt).toBeNull();
			}

			const movement = fake.movements.find((row) => row.handoverId === handover.id);
			expect(movement, `${fixture.vehicleCode} movement`).toBeDefined();
			expect(movement?.vehicleId).toBe(vehicle.id);
			expect(movement?.acceptedById).toBe(handover.respondedById);
			expect(movement?.movedAt.toISOString()).toBe(fixture.respondedAt);
			expect(movement?.logisticServiceVehicleNumber).toBe(
				handover.logisticServiceVehicleNumber,
			);

			const statusChanges = fake.statusHistory
				.filter((row) => row.handoverId === handover.id)
				.sort((left, right) => left.changedAt.getTime() - right.changedAt.getTime());
			if (fixture.medium === HandoverMediumEnum.LOGISTIC_SERVICE) {
				expect(statusChanges, `${fixture.vehicleCode} status history`).toHaveLength(2);
				expect(statusChanges[0]?.fromStatus).toBe(fixture.fromStatus);
				expect(statusChanges[0]?.toStatus).toBe(VehicleStatusEnum.IN_TRANSIT);
				expect(statusChanges[0]?.changedById).toBe(handover.initiatedById);
				expect(statusChanges[0]?.changedAt.toISOString()).toBe(fixture.createdAt);
				expect(statusChanges[1]?.fromStatus).toBe(VehicleStatusEnum.IN_TRANSIT);
				expect(statusChanges[1]?.toStatus).toBe(fixture.toStatus);
				expect(statusChanges[1]?.changedById).toBe(handover.respondedById);
				expect(statusChanges[1]?.changedAt.toISOString()).toBe(fixture.respondedAt);
			} else {
				expect(statusChanges, `${fixture.vehicleCode} status history`).toHaveLength(1);
				expect(statusChanges[0]?.fromStatus).toBe(fixture.fromStatus);
				expect(statusChanges[0]?.toStatus).toBe(fixture.toStatus);
				expect(statusChanges[0]?.changedById).toBe(handover.respondedById);
				expect(statusChanges[0]?.changedAt.toISOString()).toBe(fixture.respondedAt);
			}
		}

		expect(new Set(fake.handovers.map((row) => row.id)).size).toBe(fake.handovers.length);
		expect(new Set(fake.movements.map((row) => row.id)).size).toBe(fake.movements.length);
		expect(new Set(fake.statusHistory.map((row) => row.id)).size).toBe(
			fake.statusHistory.length,
		);

		expect(locationIdByCode.size).toBe(DUMMY_LOCATIONS.length);
		expect(new Set(fake.employees.map((employee) => employee.id)).size).toBe(
			fake.employees.length,
		);
		expect(new Set(fake.vehicles.map((vehicle) => vehicle.id)).size).toBe(fake.vehicles.length);

		const hashes = fake.employees.map((employee) => employee.passwordHash);
		expect(new Set(hashes).size).toBe(fake.employees.length);
		for (const hash of hashes) {
			expect(hash).toMatch(ARGON2ID_HASH_PREFIX);
			expect(hash).not.toContain(password);
		}

		const sample = fake.employees[0];
		expect(sample).toBeDefined();
		const sampleHash = sample?.passwordHash ?? '';
		await expect(verifyPassword(password, sampleHash)).resolves.toBe(true);
		await expect(verifyPassword('wrong-password', sampleHash)).resolves.toBe(false);
	});

	it('is idempotent and does not overwrite existing locations, employees, or vehicles', async () => {
		const fake = createFakeSeedClient();
		const client = toDatabaseClient(fake);

		const first = await seedDummyData(client, { password });
		expect(first.locations.inserted).toBe(7);
		expect(first.employees.inserted).toBe(25);
		expect(first.vehicles.inserted).toBe(10);

		const existingEmployee = fake.employees[0];
		const existingLocation = fake.locations[0];
		const existingVehicle = fake.vehicles[0];
		expect(existingEmployee).toBeDefined();
		expect(existingLocation).toBeDefined();
		expect(existingVehicle).toBeDefined();
		if (existingEmployee !== undefined) {
			existingEmployee.name = 'Manually Edited Employee';
			existingEmployee.role = 'ADMIN';
		}
		if (existingLocation !== undefined) {
			existingLocation.name = 'Manually Edited Location';
		}
		if (existingVehicle !== undefined) {
			existingVehicle.brand = 'Edited Brand';
			existingVehicle.status = 'SOLD' as VehicleStatus;
		}
		const employeeSnapshot = fake.employees.map((employee) => ({ ...employee }));
		const locationSnapshot = fake.locations.map((location) => ({ ...location }));
		const vehicleSnapshot = fake.vehicles.map((vehicle) => ({ ...vehicle }));
		const handoverSnapshot = fake.handovers.map((handover) => ({ ...handover }));
		const movementSnapshot = fake.movements.map((movement) => ({ ...movement }));
		const statusHistorySnapshot = fake.statusHistory.map((row) => ({ ...row }));

		const second = await seedDummyData(client, { password });

		expect(second).toEqual({
			locations: { expected: 7, inserted: 0 },
			employees: { expected: 25, inserted: 0 },
			vehicles: { expected: 10, inserted: 0 },
		});
		expect(fake.employees).toEqual(employeeSnapshot);
		expect(fake.locations).toEqual(locationSnapshot);
		expect(fake.vehicles).toEqual(vehicleSnapshot);
		expect(fake.handovers).toEqual(handoverSnapshot);
		expect(fake.movements).toEqual(movementSnapshot);
		expect(fake.statusHistory).toEqual(statusHistorySnapshot);
		expect(existingEmployee?.name).toBe('Manually Edited Employee');
		expect(existingLocation?.name).toBe('Manually Edited Location');
		expect(existingVehicle?.brand).toBe('Edited Brand');
	});

	it('rejects an empty seed password', async () => {
		const fake = createFakeSeedClient();

		await expect(seedDummyData(toDatabaseClient(fake), { password: '' })).rejects.toThrow(
			'Dummy data seed requires a non-empty password',
		);
		expect(fake.locations).toHaveLength(0);
		expect(fake.employees).toHaveLength(0);
		expect(fake.vehicles).toHaveLength(0);
	});
});
