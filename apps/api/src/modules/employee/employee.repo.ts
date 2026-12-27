import type { EmployeeRole } from '@vcm/database/client';
import type { DatabaseService } from '#/lib/db/database.ts';

export interface EmployeeRecord {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string | null;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export interface CreateEmployeeRecordInput {
	employeeCode: string;
	name: string;
	email: string;
	passwordHash: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string;
}

export interface LocationStatusRecord {
	id: string;
	isActive: boolean;
}

export interface EmployeeListFilters {
	search?: string;
	locationCode?: string;
	locationName?: string;
}

export interface EmployeeListResult {
	employees: EmployeeRecord[];
	total: number;
}

const employeePublicSelect = {
	id: true,
	employeeCode: true,
	name: true,
	email: true,
	phone: true,
	role: true,
	locationId: true,
	isActive: true,
	createdAt: true,
	updatedAt: true,
} as const;

/**
 * Fetches employees for the public list query.
 * Selects only non-critical columns so password hashes and QR codes never leave Postgres.
 */
export async function findAllEmployees(
	database: DatabaseService,
	filters?: EmployeeListFilters,
): Promise<EmployeeListResult> {
	const { search, locationCode, locationName } = filters ?? {};
	const locationFilter = {
		...(locationCode === undefined
			? {}
			: { code: { equals: locationCode, mode: 'insensitive' as const } }),
		...(locationName === undefined
			? {}
			: { name: { contains: locationName, mode: 'insensitive' as const } }),
	};
	const hasLocationFilter = locationCode !== undefined || locationName !== undefined;
	const where = {
		...(search === undefined
			? {}
			: {
					OR: [
						{ name: { contains: search, mode: 'insensitive' as const } },
						{ email: { contains: search, mode: 'insensitive' as const } },
					],
				}),
		...(hasLocationFilter ? { location: { is: locationFilter } } : {}),
	};

	const [employees, total] = await Promise.all([
		database.client.employee.findMany({
			where,
			select: employeePublicSelect,
			orderBy: { employeeCode: 'asc' },
		}),
		database.client.employee.count({ where }),
	]);

	return { employees, total };
}

export async function findEmployeeById(
	database: DatabaseService,
	employeeId: string,
): Promise<EmployeeRecord | null> {
	return database.client.employee.findUnique({
		where: { id: employeeId },
		select: employeePublicSelect,
	});
}

export async function findLocationById(
	database: DatabaseService,
	locationId: string,
): Promise<LocationStatusRecord | null> {
	return database.client.location.findUnique({
		where: { id: locationId },
		select: { id: true, isActive: true },
	});
}

export async function createEmployeeRecord(
	database: DatabaseService,
	input: CreateEmployeeRecordInput,
): Promise<EmployeeRecord> {
	return database.client.employee.create({
		data: {
			employeeCode: input.employeeCode,
			name: input.name,
			email: input.email,
			passwordHash: input.passwordHash,
			phone: input.phone,
			role: input.role,
			locationId: input.locationId,
		},
		select: employeePublicSelect,
	});
}
