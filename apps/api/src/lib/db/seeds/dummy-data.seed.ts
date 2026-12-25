import { randomUUID } from 'node:crypto';

import type { DatabaseClient } from '@vcm/database/client';
import { hashPassword } from '#/lib/auth/password.ts';
import { DUMMY_EMPLOYEES, type DummyEmployeeFixture } from './dummy-employees.fixtures.ts';
import { DUMMY_LOCATIONS, type DummyLocationCode } from './dummy-locations.fixtures.ts';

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
}

function resolveLocationId(
	locationCode: DummyLocationCode | undefined,
	locationIdByCode: ReadonlyMap<string, string>,
): string | null {
	if (locationCode === undefined) {
		// biome-ignore lint/nursery/noNull: Prisma represents an absent location as SQL NULL.
		return null;
	}

	const locationId = locationIdByCode.get(locationCode);
	if (locationId === undefined) {
		throw new Error(`Cannot seed employee: location "${locationCode}" is missing`);
	}

	return locationId;
}

/**
 * Seeds deterministic dummy locations and employees. Idempotent: existing rows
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
			qrCode: randomUUID(),
			role: fixture.role,
			locationId: resolveLocationId(fixture.locationCode, locationIdByCode),
			isActive: true,
		}));

		const employeeResult =
			employeeData.length > 0
				? await tx.employee.createMany({ data: employeeData, skipDuplicates: true })
				: { count: 0 };

		return {
			locations: {
				expected: DUMMY_LOCATIONS.length,
				inserted: locationResult.count,
			},
			employees: {
				expected: DUMMY_EMPLOYEES.length,
				inserted: employeeResult.count,
			},
		};
	});
}
