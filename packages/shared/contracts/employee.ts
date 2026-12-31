import {
	composeEmployeeCode,
	EMPLOYEE_CODE_SUFFIX_MAX_LENGTH,
	getAssignableEmployeeCodePrefix,
	isEmployeeCodeAllowedForRole,
	isValidEmployeeCodeSuffix,
	normalizeEmployeeCodeSuffix,
} from './employee-code.ts';
import { isEmployeeLocationRequired } from './employee-location.ts';
import {
	type AssignableEmployeeRole,
	type EMPLOYEE_ROLES,
	isAssignableEmployeeRole,
	isEmployeeRole,
} from './roles.ts';

const EMPLOYEE_CODE_MAX_LENGTH = 50;
const EMPLOYEE_NAME_MIN_LENGTH = 2;
const EMPLOYEE_NAME_MAX_LENGTH = 100;
const EMAIL_MAX_LENGTH = 254;
const PHONE_MAX_LENGTH = 32;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const SEARCH_MAX_LENGTH = 254;
const LOCATION_CODE_MAX_LENGTH = 100;
const LOCATION_NAME_MAX_LENGTH = 200;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const EMPLOYEE_FORM_LIMITS = {
	employeeCodeMaxLength: EMPLOYEE_CODE_MAX_LENGTH,
	employeeCodeSuffixMaxLength: EMPLOYEE_CODE_SUFFIX_MAX_LENGTH,
	nameMinLength: EMPLOYEE_NAME_MIN_LENGTH,
	nameMaxLength: EMPLOYEE_NAME_MAX_LENGTH,
	emailMaxLength: EMAIL_MAX_LENGTH,
	phoneMaxLength: PHONE_MAX_LENGTH,
	passwordMinLength: PASSWORD_MIN_LENGTH,
	passwordMaxLength: PASSWORD_MAX_LENGTH,
	searchMaxLength: SEARCH_MAX_LENGTH,
	locationCodeMaxLength: LOCATION_CODE_MAX_LENGTH,
	locationNameMaxLength: LOCATION_NAME_MAX_LENGTH,
} as const;

export interface Employee {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	role: (typeof EMPLOYEE_ROLES)[number];
	locationId: string | null;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface EmployeeListResponse {
	employees: Employee[];
	total: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0;
}

function isStringWithinLength(value: unknown, maxLength: number): value is string {
	return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

function isNonNegativeInteger(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

/**
 * Runtime guards are intentionally schema-library-free: mobile bundles this
 * module through Metro, where TypeBox's ESM build conflicts with Babel's
 * CommonJS transform. Validation stays strict and rejects coerced values.
 */
export function parseEmployee(value: unknown): Employee | null {
	if (!isRecord(value)) {
		return null;
	}

	const role = value.role;
	if (!isEmployeeRole(role)) {
		return null;
	}

	const phone = value.phone;
	const locationId = value.locationId;
	if (
		!isNonEmptyString(value.id) ||
		!isStringWithinLength(value.employeeCode, EMPLOYEE_CODE_MAX_LENGTH) ||
		!isStringWithinLength(value.name, EMPLOYEE_NAME_MAX_LENGTH) ||
		!isStringWithinLength(value.email, EMAIL_MAX_LENGTH) ||
		(phone !== null && typeof phone !== 'string') ||
		(locationId !== null && !isNonEmptyString(locationId)) ||
		typeof value.isActive !== 'boolean' ||
		!isNonEmptyString(value.createdAt) ||
		!isNonEmptyString(value.updatedAt)
	) {
		return null;
	}

	return {
		id: value.id,
		employeeCode: value.employeeCode,
		name: value.name,
		email: value.email,
		phone,
		role,
		locationId,
		isActive: value.isActive,
		createdAt: value.createdAt,
		updatedAt: value.updatedAt,
	};
}

export function parseEmployeeListResponse(value: unknown): EmployeeListResponse | null {
	if (!isRecord(value) || !Array.isArray(value.employees) || !isNonNegativeInteger(value.total)) {
		return null;
	}

	const employees: Employee[] = [];
	for (const item of value.employees) {
		const employee = parseEmployee(item);
		if (employee === null) {
			return null;
		}
		employees.push(employee);
	}

	return { employees, total: value.total };
}

export interface EmployeeFilters {
	search?: string;
	locationCode?: string;
	locationName?: string;
}

/**
 * Trims filters and drops empty values so the URL and API query stay stable.
 */
export function normalizeEmployeeFilters(filters: EmployeeFilters): EmployeeFilters {
	const normalized: EmployeeFilters = {};
	const search = filters.search?.trim();
	const locationCode = filters.locationCode?.trim();
	const locationName = filters.locationName?.trim();

	if (search) {
		normalized.search = search;
	}
	if (locationCode) {
		normalized.locationCode = locationCode;
	}
	if (locationName) {
		normalized.locationName = locationName;
	}

	return normalized;
}

export function buildEmployeeQueryString(filters: EmployeeFilters): string {
	const normalized = normalizeEmployeeFilters(filters);
	const entries: Array<[string, string]> = [];

	if (normalized.search !== undefined) {
		entries.push(['search', normalized.search]);
	}
	if (normalized.locationCode !== undefined) {
		entries.push(['locationCode', normalized.locationCode]);
	}
	if (normalized.locationName !== undefined) {
		entries.push(['locationName', normalized.locationName]);
	}

	if (entries.length === 0) {
		return '';
	}

	return `?${entries.map(([key, value]) => `${key}=${encodeURIComponent(value)}`).join('&')}`;
}

export interface CreateEmployeeFormValues {
	employeeCodeSuffix: string;
	name: string;
	email: string;
	phone: string;
	password: string;
	role: AssignableEmployeeRole | '';
	locationId: string;
}

export interface CreateEmployeeRequest {
	employeeCode: string;
	name: string;
	email: string;
	password: string;
	phone?: string | null;
	role: AssignableEmployeeRole;
	locationId?: string | null;
}

export interface CreateEmployeeFieldErrors {
	employeeCodeSuffix?: string;
	name?: string;
	email?: string;
	phone?: string;
	password?: string;
	role?: string;
	locationId?: string;
}

export type CreateEmployeeValidationResult =
	| { ok: true; data: CreateEmployeeRequest }
	| { ok: false; errors: CreateEmployeeFieldErrors };

export const EMPTY_CREATE_EMPLOYEE_FORM: CreateEmployeeFormValues = {
	employeeCodeSuffix: '',
	name: '',
	email: '',
	phone: '',
	password: '',
	role: '',
	locationId: '',
};

export function hasCreateEmployeeErrors(errors: CreateEmployeeFieldErrors): boolean {
	return Object.values(errors).some((error) => error !== undefined);
}

/**
 * Validates the create form with the same limits as the API before a request
 * is sent. The server still revalidates every submitted value.
 */
export function parseCreateEmployeeForm(
	values: CreateEmployeeFormValues,
): CreateEmployeeValidationResult {
	const errors: CreateEmployeeFieldErrors = {};
	const employeeCodeSuffix = normalizeEmployeeCodeSuffix(values.employeeCodeSuffix);
	const name = values.name.trim();
	const email = values.email.trim();
	const phone = values.phone.trim();
	const locationId = values.locationId.trim();

	if (!isAssignableEmployeeRole(values.role)) {
		errors.role = 'Select a role.';
	}

	if (employeeCodeSuffix.length === 0) {
		errors.employeeCodeSuffix = 'Enter an employee code.';
	} else if (
		employeeCodeSuffix.length > EMPLOYEE_CODE_SUFFIX_MAX_LENGTH ||
		!isValidEmployeeCodeSuffix(employeeCodeSuffix)
	) {
		errors.employeeCodeSuffix = 'Enter a numeric employee code (numbers only).';
	} else if (isAssignableEmployeeRole(values.role)) {
		const composed = composeEmployeeCode(
			getAssignableEmployeeCodePrefix(values.role),
			employeeCodeSuffix,
		);
		if (composed.length > EMPLOYEE_CODE_MAX_LENGTH) {
			errors.employeeCodeSuffix = `Employee code must be at most ${EMPLOYEE_CODE_MAX_LENGTH} characters.`;
		}
	}

	if (name.length === 0) {
		errors.name = 'Enter the employee name.';
	} else if (name.length < EMPLOYEE_NAME_MIN_LENGTH || name.length > EMPLOYEE_NAME_MAX_LENGTH) {
		errors.name = `Name must be between ${EMPLOYEE_NAME_MIN_LENGTH} and ${EMPLOYEE_NAME_MAX_LENGTH} characters.`;
	}

	if (email.length === 0) {
		errors.email = 'Enter an email address.';
	} else if (email.length > EMAIL_MAX_LENGTH) {
		errors.email = `Email must be at most ${EMAIL_MAX_LENGTH} characters.`;
	} else if (!EMAIL_PATTERN.test(email)) {
		errors.email = 'Enter a valid email address.';
	}

	if (phone.length > PHONE_MAX_LENGTH) {
		errors.phone = `Phone number must be at most ${PHONE_MAX_LENGTH} characters.`;
	}

	if (values.password.length === 0) {
		errors.password = 'Enter a password.';
	} else if (
		values.password.length < PASSWORD_MIN_LENGTH ||
		values.password.length > PASSWORD_MAX_LENGTH
	) {
		errors.password = `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`;
	}

	if (isAssignableEmployeeRole(values.role) && isEmployeeLocationRequired(values.role)) {
		if (locationId.length === 0) {
			errors.locationId = 'Select a location.';
		} else if (!UUID_PATTERN.test(locationId)) {
			errors.locationId = 'Select a valid location.';
		}
	} else if (locationId.length > 0 && !UUID_PATTERN.test(locationId)) {
		errors.locationId = 'Select a valid location.';
	}

	if (hasCreateEmployeeErrors(errors) || !isAssignableEmployeeRole(values.role)) {
		return { ok: false, errors };
	}

	const employeeCode = composeEmployeeCode(
		getAssignableEmployeeCodePrefix(values.role),
		employeeCodeSuffix,
	);
	if (!isEmployeeCodeAllowedForRole(employeeCode, values.role)) {
		return {
			ok: false,
			errors: { ...errors, employeeCodeSuffix: 'Enter a valid employee code.' },
		};
	}

	return {
		ok: true,
		data: {
			employeeCode,
			name,
			email,
			password: values.password,
			...(phone.length > 0 ? { phone } : {}),
			role: values.role,
			...((isEmployeeLocationRequired(values.role) || locationId.length > 0) && {
				locationId: locationId.length > 0 ? locationId : null,
			}),
		},
	};
}
