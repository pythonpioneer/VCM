export const EMPLOYEE_ROLES = [
	'ADMIN',
	'OPERATIONS_MANAGER',
	'WAREHOUSE_EMPLOYEE',
	'RUNNER',
	'WORKSHOP_EMPLOYEE',
	'SHOWROOM_EMPLOYEE',
	'VIEWER',
] as const;

export type EmployeeRole = (typeof EMPLOYEE_ROLES)[number];

// New admins are intentionally not created from the employee form; multiple
// admins are outside the MVP scope.
export const ASSIGNABLE_EMPLOYEE_ROLES = [
	'OPERATIONS_MANAGER',
	'WAREHOUSE_EMPLOYEE',
	'RUNNER',
	'WORKSHOP_EMPLOYEE',
	'SHOWROOM_EMPLOYEE',
	'VIEWER',
] as const;

export type AssignableEmployeeRole = (typeof ASSIGNABLE_EMPLOYEE_ROLES)[number];

const employeeRoleSet: ReadonlySet<string> = new Set(EMPLOYEE_ROLES);
const assignableEmployeeRoleSet: ReadonlySet<string> = new Set(ASSIGNABLE_EMPLOYEE_ROLES);

export const EMPLOYEE_ROLE_LABELS: Record<EmployeeRole, string> = {
	ADMIN: 'Admin',
	OPERATIONS_MANAGER: 'Operations Manager',
	WAREHOUSE_EMPLOYEE: 'Warehouse Employee',
	RUNNER: 'Runner',
	WORKSHOP_EMPLOYEE: 'Workshop Employee',
	SHOWROOM_EMPLOYEE: 'Showroom Employee',
	VIEWER: 'Viewer',
};

export const EMPLOYEE_ROLE_DESCRIPTIONS: Record<EmployeeRole, string> = {
	ADMIN: 'Full employee management and operational access.',
	OPERATIONS_MANAGER: 'Can view the employee directory and manage operations.',
	WAREHOUSE_EMPLOYEE: 'Handles vehicle custody at warehouse locations.',
	RUNNER: 'Transfers vehicles between operational locations.',
	WORKSHOP_EMPLOYEE: 'Handles vehicle custody at workshop locations.',
	SHOWROOM_EMPLOYEE: 'Handles vehicle custody at showroom and store locations.',
	VIEWER: 'Read-only access to permitted operational information.',
};

export function isEmployeeRole(value: unknown): value is EmployeeRole {
	return typeof value === 'string' && employeeRoleSet.has(value);
}

export function isAssignableEmployeeRole(value: unknown): value is AssignableEmployeeRole {
	return typeof value === 'string' && assignableEmployeeRoleSet.has(value);
}

export function canViewEmployees(role: EmployeeRole): boolean {
	return role === 'ADMIN' || role === 'OPERATIONS_MANAGER';
}

export function canCreateEmployees(role: EmployeeRole): boolean {
	return role === 'ADMIN';
}

export type LandingRoute = '/employees' | '/custody' | '/profile';

export function getLandingRoute(role: EmployeeRole): LandingRoute {
	if (canViewEmployees(role)) {
		return '/employees';
	}
	if (role === 'VIEWER') {
		return '/profile';
	}
	return '/custody';
}
