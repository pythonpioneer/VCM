import type {
	DatabaseClient,
	EmployeeCreateManyInput,
	EmployeeRole,
	LocationCreateManyInput,
	LocationType,
} from '@vcm/database/client';
import { EmployeeRole as EmployeeRoleEnum } from '@vcm/database/client';
import { describe, expect, it } from 'vitest';
import { verifyPassword } from '#/lib/auth/password.ts';
import { seedDummyData } from '../dummy-data.seed.ts';
import { DUMMY_EMPLOYEES } from '../dummy-employees.fixtures.ts';
import { DUMMY_LOCATIONS } from '../dummy-locations.fixtures.ts';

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
	qrCode: string;
	role: EmployeeRole;
	locationId?: string;
	isActive: boolean;
}

interface FakeSeedClient {
	locations: StoredLocation[];
	employees: StoredEmployee[];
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
		}): Promise<{ employeeCode: string }[]>;
	};
	$transaction<T>(callback: (tx: FakeSeedClient) => Promise<T>): Promise<T>;
}

function createFakeSeedClient(): FakeSeedClient {
	const locations: StoredLocation[] = [];
	const employees: StoredEmployee[] = [];

	const fake: FakeSeedClient = {
		locations,
		employees,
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
							employee.qrCode === item.qrCode ||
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
						qrCode: item.qrCode ?? '',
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
					.map((employee) => ({ employeeCode: employee.employeeCode }));
			},
		},
		async $transaction<T>(callback: (tx: FakeSeedClient) => Promise<T>): Promise<T> {
			return callback(fake);
		},
	};

	return fake;
}

function toDatabaseClient(fake: FakeSeedClient): DatabaseClient {
	// biome-ignore lint/nursery/noUnsafeTypeAssertion: minimal in-memory fake for seed tests.
	return fake as unknown as DatabaseClient;
}

describe('seedDummyData', () => {
	const password = 'test-only-password-123';

	it('seeds locations and employees with hashed passwords and mapped location ids', async () => {
		const fake = createFakeSeedClient();

		const result = await seedDummyData(toDatabaseClient(fake), { password });

		expect(result).toEqual({
			locations: { expected: 7, inserted: 7 },
			employees: { expected: 13, inserted: 13 },
		});
		expect(fake.locations).toHaveLength(DUMMY_LOCATIONS.length);
		expect(fake.employees).toHaveLength(DUMMY_EMPLOYEES.length);

		const locationIdByCode = new Map(
			fake.locations.map((location) => [location.code, location.id]),
		);
		const employeeByCode = new Map(
			fake.employees.map((employee) => [employee.employeeCode, employee]),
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

		expect(locationIdByCode.size).toBe(DUMMY_LOCATIONS.length);
		expect(new Set(fake.employees.map((employee) => employee.qrCode)).size).toBe(
			fake.employees.length,
		);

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

	it('is idempotent and does not overwrite existing locations or employees', async () => {
		const fake = createFakeSeedClient();
		const client = toDatabaseClient(fake);

		const first = await seedDummyData(client, { password });
		expect(first.locations.inserted).toBe(7);
		expect(first.employees.inserted).toBe(13);

		const existingEmployee = fake.employees[0];
		const existingLocation = fake.locations[0];
		expect(existingEmployee).toBeDefined();
		expect(existingLocation).toBeDefined();
		if (existingEmployee !== undefined) {
			existingEmployee.name = 'Manually Edited Employee';
			existingEmployee.role = 'ADMIN';
		}
		if (existingLocation !== undefined) {
			existingLocation.name = 'Manually Edited Location';
		}
		const employeeSnapshot = fake.employees.map((employee) => ({ ...employee }));
		const locationSnapshot = fake.locations.map((location) => ({ ...location }));

		const second = await seedDummyData(client, { password });

		expect(second).toEqual({
			locations: { expected: 7, inserted: 0 },
			employees: { expected: 13, inserted: 0 },
		});
		expect(fake.employees).toEqual(employeeSnapshot);
		expect(fake.locations).toEqual(locationSnapshot);
		expect(existingEmployee?.name).toBe('Manually Edited Employee');
		expect(existingLocation?.name).toBe('Manually Edited Location');
	});

	it('rejects an empty seed password', async () => {
		const fake = createFakeSeedClient();

		await expect(seedDummyData(toDatabaseClient(fake), { password: '' })).rejects.toThrow(
			'Dummy data seed requires a non-empty password',
		);
		expect(fake.locations).toHaveLength(0);
		expect(fake.employees).toHaveLength(0);
	});
});
