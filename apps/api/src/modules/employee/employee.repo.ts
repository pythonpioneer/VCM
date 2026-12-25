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

/**
 * Fetches employees for the public list query.
 * Selects only non-critical columns so password hashes and QR codes never leave Postgres.
 */
export async function findAllEmployees(database: DatabaseService): Promise<EmployeeRecord[]> {
	return database.client.employee.findMany({
		select: {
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
		},
		orderBy: { employeeCode: 'asc' },
	});
}
