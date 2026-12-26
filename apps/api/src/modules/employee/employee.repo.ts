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
export async function findAllEmployees(database: DatabaseService): Promise<EmployeeRecord[]> {
	return database.client.employee.findMany({
		select: employeePublicSelect,
		orderBy: { employeeCode: 'asc' },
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
