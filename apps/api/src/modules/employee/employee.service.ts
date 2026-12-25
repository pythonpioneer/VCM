import type { EmployeeRole } from '@vcm/database/client';
import type { DatabaseService } from '#/lib/db/database.ts';

export interface EmployeeListItem {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string | null;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

/**
 * Lists employees without critical fields (password hash, QR code).
 * Uses an explicit select so sensitive columns are not fetched from Postgres,
 * and an explicit field map so future Employee columns cannot leak by default.
 */
export async function listEmployees(database: DatabaseService): Promise<EmployeeListItem[]> {
	const employees = await database.client.employee.findMany({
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

	return employees.map((employee) => ({
		id: employee.id,
		employeeCode: employee.employeeCode,
		name: employee.name,
		email: employee.email,
		phone: employee.phone,
		role: employee.role,
		locationId: employee.locationId,
		isActive: employee.isActive,
		createdAt: employee.createdAt.toISOString(),
		updatedAt: employee.updatedAt.toISOString(),
	}));
}
