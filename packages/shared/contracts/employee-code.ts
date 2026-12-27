import type { AssignableEmployeeRole, EmployeeRole } from './roles.ts';

export const EMPLOYEE_CODE_PREFIX_BY_ROLE = {
	ADMIN: 'ADM',
	OPERATIONS_MANAGER: 'OM',
	WAREHOUSE_EMPLOYEE: 'WH',
	RUNNER: 'RN',
	WORKSHOP_EMPLOYEE: 'WS',
	SHOWROOM_EMPLOYEE: 'SR',
	VIEWER: 'VW',
} as const satisfies Record<EmployeeRole, string>;

export type EmployeeCodePrefix = (typeof EMPLOYEE_CODE_PREFIX_BY_ROLE)[EmployeeRole];

export const EMPLOYEE_CODE_SUFFIX_MIN_LENGTH = 1;
export const EMPLOYEE_CODE_SUFFIX_MAX_LENGTH = 43;
const EMPLOYEE_CODE_SUFFIX_PATTERN = /^[0-9]+$/;

export function getEmployeeCodePrefix(role: EmployeeRole): EmployeeCodePrefix {
	return EMPLOYEE_CODE_PREFIX_BY_ROLE[role];
}

export function getAssignableEmployeeCodePrefix(role: AssignableEmployeeRole): EmployeeCodePrefix {
	return EMPLOYEE_CODE_PREFIX_BY_ROLE[role];
}

export function normalizeEmployeeCodeSuffix(value: string): string {
	return value.trim();
}

export function composeEmployeeCode(prefix: EmployeeCodePrefix, suffix: string): string {
	return `${prefix}-${normalizeEmployeeCodeSuffix(suffix)}`;
}

export function isValidEmployeeCodeSuffix(value: string): boolean {
	const normalized = normalizeEmployeeCodeSuffix(value);
	return (
		normalized.length >= EMPLOYEE_CODE_SUFFIX_MIN_LENGTH &&
		normalized.length <= EMPLOYEE_CODE_SUFFIX_MAX_LENGTH &&
		EMPLOYEE_CODE_SUFFIX_PATTERN.test(normalized)
	);
}

export function getExpectedEmployeeCodePrefix(employeeCode: string): string | null {
	const separatorIndex = employeeCode.indexOf('-');
	if (separatorIndex <= 0) {
		return null;
	}
	return employeeCode.slice(0, separatorIndex).toUpperCase();
}

export function isEmployeeCodePrefixAllowedForRole(
	prefix: string,
	role: EmployeeRole,
): boolean {
	return prefix.toUpperCase() === EMPLOYEE_CODE_PREFIX_BY_ROLE[role];
}

export function isEmployeeCodeAllowedForRole(employeeCode: string, role: EmployeeRole): boolean {
	const normalizedCode = employeeCode.trim().toUpperCase();
	const prefix = EMPLOYEE_CODE_PREFIX_BY_ROLE[role];
	const suffix = normalizedCode.startsWith(`${prefix}-`)
		? normalizedCode.slice(prefix.length + 1)
		: '';
	return suffix.length > 0 && isValidEmployeeCodeSuffix(suffix);
}

export function splitEmployeeCodeForRole(
	employeeCode: string,
	role: EmployeeRole,
): { prefix: EmployeeCodePrefix; suffix: string } | null {
	const normalizedCode = employeeCode.trim().toUpperCase();
	const prefix = EMPLOYEE_CODE_PREFIX_BY_ROLE[role];
	const marker = `${prefix}-`;
	if (!normalizedCode.startsWith(marker)) {
		return null;
	}
	const suffix = normalizedCode.slice(marker.length);
	if (!isValidEmployeeCodeSuffix(suffix)) {
		return null;
	}
	return { prefix, suffix };
}
