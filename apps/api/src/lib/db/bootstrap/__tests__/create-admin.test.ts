import { type DatabaseClient, EmployeeRole, type LocationType } from '@vcm/database/client';
import { describe, expect, it } from 'vitest';
import { verifyPassword } from '#/lib/auth/password.ts';
import { CreateAdminError, type CreateAdminInput, createAdmin } from '../create-admin.ts';

const ARGON2ID_HASH_PREFIX = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/;
const PASSWORD = 'test-only-password-123';

interface StoredLocation {
	id: string;
	code: string;
	name: string;
	type: LocationType;
	isActive: boolean;
}

interface StoredEmployee {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	passwordHash: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string | null;
	isActive: boolean;
}

interface UniqueError extends Error {
	code: string;
	meta: { target: string[] };
}

function uniqueError(target: string[]): UniqueError {
	const error = new Error('Unique constraint failed') as UniqueError;
	error.code = 'P2002';
	error.meta = { target };
	return error;
}

interface FakeAdminClient {
	locations: StoredLocation[];
	employees: StoredEmployee[];
	locationQueryCount: number;
	nextLocationCreateConflict: string[] | null;
	employee: {
		findFirst(input: {
			where: { role: EmployeeRole };
			select: { employeeCode: true; email: true };
		}): Promise<{ employeeCode: string; email: string } | null>;
		create(input: {
			data: {
				employeeCode: string;
				name: string;
				email: string;
				passwordHash: string;
				phone: string | null;
				role: EmployeeRole;
				locationId: string;
				isActive: boolean;
			};
			select: {
				id: true;
				employeeCode: true;
				name: true;
				email: true;
				phone: true;
				role: true;
				locationId: true;
				isActive: true;
			};
		}): Promise<{
			id: string;
			employeeCode: string;
			name: string;
			email: string;
			phone: string | null;
			role: EmployeeRole;
			locationId: string | null;
			isActive: boolean;
		}>;
	};
	location: {
		findUnique(input: {
			where: { code: string };
			select: { id: true; code: true; name: true; type: true; isActive: true };
		}): Promise<StoredLocation | null>;
		create(input: {
			data: { code: string; name: string; type: LocationType };
			select: { id: true };
		}): Promise<{ id: string }>;
	};
	$transaction<T>(
		callback: (tx: FakeAdminClient) => Promise<T>,
		options?: { isolationLevel?: string },
	): Promise<T>;
}

function createFakeAdminClient(): FakeAdminClient {
	const locations: StoredLocation[] = [];
	const employees: StoredEmployee[] = [];

	const fake: FakeAdminClient = {
		locations,
		employees,
		locationQueryCount: 0,
		nextLocationCreateConflict: null,
		location: {
			async findUnique({ where }) {
				fake.locationQueryCount += 1;
				const location = locations.find((entry) => entry.code === where.code);
				return location ?? null;
			},
			async create({ data }) {
				if (fake.nextLocationCreateConflict !== null) {
					const target = fake.nextLocationCreateConflict;
					fake.nextLocationCreateConflict = null;
					throw uniqueError(target);
				}
				if (locations.some((entry) => entry.code === data.code)) {
					throw uniqueError(['code']);
				}
				const location: StoredLocation = {
					id: `loc-${locations.length + 1}`,
					code: data.code,
					name: data.name,
					type: data.type,
					isActive: true,
				};
				locations.push(location);
				return { id: location.id };
			},
		},
		employee: {
			async findFirst({ where }) {
				const employee = employees.find((entry) => entry.role === where.role);
				return employee === undefined
					? null
					: { employeeCode: employee.employeeCode, email: employee.email };
			},
			async create({ data }) {
				const codeConflict = employees.some(
					(entry) => entry.employeeCode === data.employeeCode,
				);
				const emailConflict = employees.some((entry) => entry.email === data.email);
				const phoneConflict =
					data.phone !== null && employees.some((entry) => entry.phone === data.phone);
				if (codeConflict || emailConflict || phoneConflict) {
					const target = codeConflict
						? ['employeeCode']
						: emailConflict
							? ['email']
							: ['phone'];
					throw uniqueError(target);
				}
				const employee: StoredEmployee = {
					id: `emp-${employees.length + 1}`,
					...data,
				};
				employees.push(employee);
				return {
					id: employee.id,
					employeeCode: employee.employeeCode,
					name: employee.name,
					email: employee.email,
					phone: employee.phone,
					role: employee.role,
					locationId: employee.locationId,
					isActive: employee.isActive,
				};
			},
		},
		async $transaction<T>(
			callback: (tx: FakeAdminClient) => Promise<T>,
			_options?: { isolationLevel?: string },
		): Promise<T> {
			// Mirror a rolled-back transaction so failed writes leave no location behind.
			const locationSnapshot = [...locations];
			const employeeSnapshot = [...employees];
			try {
				return await callback(fake);
			} catch (error) {
				locations.splice(0, locations.length, ...locationSnapshot);
				employees.splice(0, employees.length, ...employeeSnapshot);
				throw error;
			}
		},
	};

	return fake;
}

function toDatabaseClient(fake: FakeAdminClient): DatabaseClient {
	return fake as unknown as DatabaseClient;
}

function seedLocation(
	fake: FakeAdminClient,
	overrides: Partial<StoredLocation> = {},
): StoredLocation {
	const location: StoredLocation = {
		id: 'loc-existing',
		code: 'WH-GGN',
		name: 'Warehouse Gurugram',
		type: 'WAREHOUSE',
		isActive: true,
		...overrides,
	};
	fake.locations.push(location);
	return location;
}

function seedEmployee(
	fake: FakeAdminClient,
	overrides: Partial<StoredEmployee> = {},
): StoredEmployee {
	const employee: StoredEmployee = {
		id: 'emp-existing',
		employeeCode: 'VW-001',
		name: 'Existing Viewer',
		email: 'viewer@example.com',
		passwordHash: 'placeholder-hash',
		phone: null,
		role: EmployeeRole.VIEWER,
		locationId: null,
		isActive: true,
		...overrides,
	};
	fake.employees.push(employee);
	return employee;
}

const baseInput: CreateAdminInput = {
	employeeCode: 'ADM-001',
	name: 'Ops Admin',
	email: 'Admin@Example.com',
	password: PASSWORD,
	locationCode: 'WH-GGN',
};

describe('createAdmin', () => {
	it('creates an ADMIN with an Argon2id hash linked to an existing location', async () => {
		const fake = createFakeAdminClient();
		const location = seedLocation(fake);

		const result = await createAdmin(toDatabaseClient(fake), baseInput);

		expect(result.action).toBe('created');
		expect(result.employee).toMatchObject({
			employeeCode: 'ADM-001',
			name: 'Ops Admin',
			email: 'admin@example.com',
			phone: null,
			role: 'ADMIN',
			isActive: true,
			locationId: location.id,
		});
		expect(result.location).toEqual({
			id: location.id,
			code: 'WH-GGN',
			name: 'Warehouse Gurugram',
			type: 'WAREHOUSE',
			created: false,
		});
		expect(fake.employees).toHaveLength(1);

		const stored = fake.employees[0];
		expect(stored?.role).toBe(EmployeeRole.ADMIN);
		expect(stored?.locationId).toBe(location.id);
		expect(stored?.passwordHash).toMatch(ARGON2ID_HASH_PREFIX);
		expect(stored?.passwordHash).not.toContain(PASSWORD);

		const serializedResult = JSON.stringify(result);
		expect(serializedResult).not.toContain(PASSWORD);
		expect(serializedResult).not.toContain(stored?.passwordHash ?? 'unreachable');

		await expect(verifyPassword(PASSWORD, stored?.passwordHash ?? '')).resolves.toBe(true);
	});

	it('creates the initial location and admin together on a fresh database', async () => {
		const fake = createFakeAdminClient();

		const result = await createAdmin(toDatabaseClient(fake), {
			...baseInput,
			locationCode: 'WH-NEW',
			locationName: 'Warehouse New',
			locationType: 'warehouse',
		});

		expect(result.action).toBe('created');
		expect(result.location).toMatchObject({
			code: 'WH-NEW',
			name: 'Warehouse New',
			type: 'WAREHOUSE',
			created: true,
		});
		expect(fake.locations).toHaveLength(1);
		expect(fake.locations[0]).toMatchObject({
			id: result.location.id,
			code: 'WH-NEW',
			type: 'WAREHOUSE',
			isActive: true,
		});
		expect(fake.employees[0]?.locationId).toBe(result.location.id);
	});

	it('refuses to create a second admin and does not write anything', async () => {
		const fake = createFakeAdminClient();
		seedLocation(fake);
		seedEmployee(fake, {
			employeeCode: 'ADM-000',
			email: 'existing-admin@example.com',
			role: EmployeeRole.ADMIN,
		});

		await expect(createAdmin(toDatabaseClient(fake), baseInput)).rejects.toThrow(
			'An ADMIN already exists (ADM-000 / existing-admin@example.com)',
		);

		expect(fake.employees).toHaveLength(1);
		expect(fake.locationQueryCount).toBe(0);
	});

	it('rolls back a newly created location when the employee insert conflicts', async () => {
		const fake = createFakeAdminClient();
		seedEmployee(fake, { email: 'admin@example.com' });

		const promise = createAdmin(toDatabaseClient(fake), {
			...baseInput,
			email: 'admin@example.com',
			locationCode: 'WH-NEW',
			locationName: 'Warehouse New',
			locationType: 'WAREHOUSE',
		});

		await expect(promise).rejects.toBeInstanceOf(CreateAdminError);
		await expect(promise).rejects.toThrow('same email already exists');

		expect(fake.locations).toHaveLength(0);
		expect(fake.employees).toHaveLength(1);
		expect(fake.employees[0]?.role).toBe(EmployeeRole.VIEWER);
	});

	it('aggregates invalid input errors before touching the database', async () => {
		const fake = createFakeAdminClient();

		let caught: unknown;
		try {
			await createAdmin(toDatabaseClient(fake), {
				employeeCode: 'WH-001',
				name: 'A',
				email: 'not-an-email',
				password: 'short',
				locationCode: '  ',
			});
		} catch (error) {
			caught = error;
		}

		expect(caught).toBeInstanceOf(CreateAdminError);
		const details = (caught as CreateAdminError).details;
		expect(
			details.some((detail) =>
				detail.startsWith('Employee code (--code / ADMIN_EMPLOYEE_CODE):'),
			),
		).toBe(true);
		expect(details.some((detail) => detail.startsWith('Name (--name / ADMIN_NAME):'))).toBe(
			true,
		);
		expect(details.some((detail) => detail.startsWith('Email (--email / ADMIN_EMAIL):'))).toBe(
			true,
		);
		expect(details.some((detail) => detail.startsWith('Password:'))).toBe(true);
		expect(
			details.some((detail) =>
				detail.startsWith('Location code (--location-code / ADMIN_LOCATION_CODE):'),
			),
		).toBe(true);
		expect(fake.locationQueryCount).toBe(0);
		expect(fake.employees).toHaveLength(0);
	});

	it('requires location name and type when the location does not exist yet', async () => {
		const fake = createFakeAdminClient();

		await expect(
			createAdmin(toDatabaseClient(fake), { ...baseInput, locationCode: 'WH-MISSING' }),
		).rejects.toMatchObject({
			name: 'CreateAdminError',
			details: [
				expect.stringContaining('ADMIN_LOCATION_NAME'),
				expect.stringContaining('ADMIN_LOCATION_TYPE'),
			],
		});
		expect(fake.locations).toHaveLength(0);
		expect(fake.employees).toHaveLength(0);
	});

	it('rejects an existing location whose type cannot be assigned to ADMIN', async () => {
		const fake = createFakeAdminClient();
		seedLocation(fake, { code: 'CUST-001', type: 'CUSTOMER' });

		await expect(
			createAdmin(toDatabaseClient(fake), { ...baseInput, locationCode: 'CUST-001' }),
		).rejects.toThrow('type CUSTOMER; ADMIN locations must be one of');
		expect(fake.employees).toHaveLength(0);
	});

	it('rejects an inactive location', async () => {
		const fake = createFakeAdminClient();
		seedLocation(fake, { isActive: false });

		await expect(createAdmin(toDatabaseClient(fake), baseInput)).rejects.toThrow('inactive');
		expect(fake.employees).toHaveLength(0);
	});

	it('rejects invalid location types for creation before opening a transaction', async () => {
		const fake = createFakeAdminClient();

		await expect(
			createAdmin(toDatabaseClient(fake), {
				...baseInput,
				locationCode: 'CUST-001',
				locationName: 'Customer Point',
				locationType: 'CUSTOMER',
			}),
		).rejects.toMatchObject({
			details: [expect.stringContaining('ADMIN_LOCATION_TYPE')],
		});
		expect(fake.locations).toHaveLength(0);
	});

	it('maps a concurrent location code conflict to a friendly error', async () => {
		const fake = createFakeAdminClient();
		// Simulate another operator creating the location between lookup and insert.
		fake.nextLocationCreateConflict = ['code'];

		const promise = createAdmin(toDatabaseClient(fake), {
			...baseInput,
			locationCode: 'WH-RACE',
			locationName: 'Warehouse Race',
			locationType: 'WAREHOUSE',
		});

		await expect(promise).rejects.toThrow('same code already exists');
		expect(fake.locations).toHaveLength(0);
		expect(fake.employees).toHaveLength(0);
	});

	it('reports dry-run results without writing rows or creating locations', async () => {
		const fake = createFakeAdminClient();
		const location = seedLocation(fake);

		const existingLocationResult = await createAdmin(toDatabaseClient(fake), {
			...baseInput,
			dryRun: true,
		});

		expect(existingLocationResult).toEqual({
			action: 'dry-run',
			employee: {
				id: null,
				employeeCode: 'ADM-001',
				name: 'Ops Admin',
				email: 'admin@example.com',
				phone: null,
				role: 'ADMIN',
				isActive: true,
				locationId: location.id,
			},
			location: {
				id: location.id,
				code: location.code,
				name: location.name,
				type: location.type,
				created: false,
			},
		});

		const missingLocationResult = await createAdmin(toDatabaseClient(fake), {
			...baseInput,
			dryRun: true,
			locationCode: 'WH-NEW',
			locationName: 'Warehouse New',
			locationType: 'WAREHOUSE',
		});

		expect(missingLocationResult.employee.locationId).toBeNull();
		expect(missingLocationResult.location).toEqual({
			id: null,
			code: 'WH-NEW',
			name: 'Warehouse New',
			type: 'WAREHOUSE',
			created: true,
		});
		expect(fake.locations).toHaveLength(1);
		expect(fake.employees).toHaveLength(0);
	});

	it('normalizes employee code and email and keeps an optional phone', async () => {
		const fake = createFakeAdminClient();
		seedLocation(fake);

		const result = await createAdmin(toDatabaseClient(fake), {
			...baseInput,
			employeeCode: ' adm-002 ',
			email: '  MIXED@Example.COM ',
			phone: ' +91-9000000000 ',
		});

		expect(result.employee.employeeCode).toBe('ADM-002');
		expect(result.employee.email).toBe('mixed@example.com');
		expect(result.employee.phone).toBe('+91-9000000000');
		expect(fake.employees[0]?.phone).toBe('+91-9000000000');
	});
});
