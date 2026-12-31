import type { LocationType } from './location.ts';
import type { EmployeeRole } from './roles.ts';

const NO_LOCATION: readonly [] = [];
const OPERATIONAL_LOCATION_TYPES = [
	'PROCUREMENT_POINT',
	'YARD',
	'WAREHOUSE',
	'WORKSHOP',
	'STORE',
] as const satisfies readonly LocationType[];

const ALLOWED_LOCATION_TYPES_BY_ROLE = {
	ADMIN: OPERATIONAL_LOCATION_TYPES,
	OPERATIONS_MANAGER: OPERATIONAL_LOCATION_TYPES,
	WAREHOUSE_EMPLOYEE: ['WAREHOUSE'],
	RUNNER: NO_LOCATION,
	WORKSHOP_EMPLOYEE: ['WORKSHOP'],
	SHOWROOM_EMPLOYEE: ['STORE'],
	VIEWER: OPERATIONAL_LOCATION_TYPES,
} as const satisfies Record<EmployeeRole, readonly LocationType[]>;

export function isEmployeeLocationRequired(role: EmployeeRole): boolean {
	return role !== 'RUNNER' && role !== 'OPERATIONS_MANAGER';
}

export function isEmployeeLocationOptional(role: EmployeeRole): boolean {
	return role === 'OPERATIONS_MANAGER';
}

export function isEmployeeLocationForbidden(role: EmployeeRole): boolean {
	return role === 'RUNNER';
}

export function getAllowedLocationTypesForRole(role: EmployeeRole): readonly LocationType[] {
	return ALLOWED_LOCATION_TYPES_BY_ROLE[role];
}

export function canAssignLocationTypeToRole(
	role: EmployeeRole,
	locationType: LocationType,
): boolean {
	return (ALLOWED_LOCATION_TYPES_BY_ROLE[role] as readonly LocationType[]).includes(locationType);
}
