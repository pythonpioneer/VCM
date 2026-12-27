import type { EmployeeRole } from './roles.ts';

export function canViewVehicles(role: EmployeeRole): boolean {
	return (
		role === 'ADMIN' ||
		role === 'OPERATIONS_MANAGER' ||
		role === 'WAREHOUSE_EMPLOYEE' ||
		role === 'WORKSHOP_EMPLOYEE' ||
		role === 'SHOWROOM_EMPLOYEE'
	);
}

export function canCreateVehicles(role: EmployeeRole): boolean {
	return role === 'ADMIN' || role === 'OPERATIONS_MANAGER';
}
