import { describe, expect, it } from 'vitest';
import type { CreateEmployeeFormValues } from '../employee.ts';
import {
	buildEmployeeQueryString,
	EMPLOYEE_FORM_LIMITS,
	normalizeEmployeeFilters,
	parseCreateEmployeeForm,
	parseEmployee,
	parseEmployeeListResponse,
} from '../employee.ts';
import { parseLocationListResponse } from '../location.ts';
import {
	ASSIGNABLE_EMPLOYEE_ROLES,
	canCreateEmployees,
	canViewEmployees,
	EMPLOYEE_ROLE_DESCRIPTIONS,
	EMPLOYEE_ROLE_LABELS,
	EMPLOYEE_ROLES,
	getLandingRoute,
	isAssignableEmployeeRole,
	isEmployeeRole,
} from '../roles.ts';

const validEmployee = {
	id: '11111111-1111-4111-8111-111111111111',
	employeeCode: 'WH-001',
	name: 'Priya Sharma',
	email: 'priya@vcm.test',
	phone: null,
	role: 'WAREHOUSE_EMPLOYEE',
	locationId: '22222222-2222-4222-8222-222222222222',
	isActive: true,
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
};

const validLocation = {
	id: '22222222-2222-4222-8222-222222222222',
	code: 'WH-GGN',
	name: 'Warehouse Gurgaon',
	type: 'WAREHOUSE',
	isActive: true,
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
};

function makeForm(overrides: Partial<CreateEmployeeFormValues> = {}): CreateEmployeeFormValues {
	return {
		employeeCode: ' WH-101 ',
		name: '  Arjun Rao  ',
		email: ' arjun@vcm.test ',
		phone: ' +91 98765 43210 ',
		password: 'secure-password',
		role: 'WAREHOUSE_EMPLOYEE',
		locationId: '22222222-2222-4222-8222-222222222222',
		...overrides,
	};
}

describe('employee role helpers', () => {
	it('exposes complete role labels and descriptions', () => {
		for (const role of EMPLOYEE_ROLES) {
			expect(EMPLOYEE_ROLE_LABELS[role].length).toBeGreaterThan(0);
			expect(EMPLOYEE_ROLE_DESCRIPTIONS[role].length).toBeGreaterThan(0);
		}
	});

	it('validates known and assignable roles', () => {
		expect(isEmployeeRole('ADMIN')).toBe(true);
		expect(isEmployeeRole('SUPER_ADMIN')).toBe(false);
		expect(isAssignableEmployeeRole('VIEWER')).toBe(true);
		expect(isAssignableEmployeeRole('ADMIN')).toBe(false);
		expect(ASSIGNABLE_EMPLOYEE_ROLES).not.toContain('ADMIN');
	});

	it('limits directory and creation access by role', () => {
		expect(canViewEmployees('ADMIN')).toBe(true);
		expect(canViewEmployees('OPERATIONS_MANAGER')).toBe(true);
		expect(canViewEmployees('VIEWER')).toBe(false);
		expect(canCreateEmployees('ADMIN')).toBe(true);
		expect(canCreateEmployees('OPERATIONS_MANAGER')).toBe(false);
	});

	it('routes roles to their landing page', () => {
		expect(getLandingRoute('ADMIN')).toBe('/employees');
		expect(getLandingRoute('OPERATIONS_MANAGER')).toBe('/employees');
		expect(getLandingRoute('RUNNER')).toBe('/profile');
		expect(EMPLOYEE_ROLE_LABELS.WAREHOUSE_EMPLOYEE).toBe('Warehouse Employee');
	});
});

describe('API response contracts', () => {
	it('parses valid employee and location responses', () => {
		expect(parseEmployee(validEmployee)).toEqual(validEmployee);
		expect(parseEmployeeListResponse({ employees: [validEmployee], total: 1 })).toEqual({
			employees: [validEmployee],
			total: 1,
		});
		expect(parseLocationListResponse({ locations: [validLocation], total: 1 })).toEqual({
			locations: [validLocation],
			total: 1,
		});
	});

	it('rejects malformed or incomplete API responses', () => {
		expect(parseEmployee({ ...validEmployee, role: 'OWNER' })).toBeNull();
		expect(parseEmployee({ ...validEmployee, locationId: 42 })).toBeNull();
		expect(parseEmployeeListResponse({ employees: [validEmployee] })).toBeNull();
		expect(
			parseLocationListResponse({
				locations: [{ ...validLocation, type: 'GARAGE' }],
				total: 1,
			}),
		).toBeNull();
		expect(parseLocationListResponse({ locations: [], total: -1 })).toBeNull();
	});
});

describe('employee filters', () => {
	it('trims values and drops empty filters', () => {
		expect(
			normalizeEmployeeFilters({
				search: '  priya ',
				locationCode: '  ',
				locationName: ' WH ',
			}),
		).toEqual({
			search: 'priya',
			locationName: 'WH',
		});
	});

	it('encodes normalized filters into a query string', () => {
		expect(buildEmployeeQueryString({})).toBe('');
		const query = buildEmployeeQueryString({
			search: '  priya sharma ',
			locationCode: 'WH-GGN',
		});
		expect(query).toContain('search=priya%20sharma');
		const params = new URLSearchParams(query);
		expect(params.get('search')).toBe('priya sharma');
		expect(params.get('locationCode')).toBe('WH-GGN');
		expect(params.size).toBe(2);
	});
});

describe('create employee form validation', () => {
	it('returns trimmed, validated request data', () => {
		const result = parseCreateEmployeeForm(makeForm());
		expect(result).toEqual({
			ok: true,
			data: {
				employeeCode: 'WH-101',
				name: 'Arjun Rao',
				email: 'arjun@vcm.test',
				phone: '+91 98765 43210',
				password: 'secure-password',
				role: 'WAREHOUSE_EMPLOYEE',
				locationId: '22222222-2222-4222-8222-222222222222',
			},
		});
	});

	it('omits an empty optional phone field', () => {
		const result = parseCreateEmployeeForm(makeForm({ phone: '  ' }));
		expect(result.ok).toBe(true);
		if (result.ok) {
			expect(result.data.phone).toBeUndefined();
		}
	});

	it('rejects invalid fields with per-field messages', () => {
		const result = parseCreateEmployeeForm({
			employeeCode: ' ',
			name: 'A',
			email: 'not-an-email',
			phone: 'x'.repeat(EMPLOYEE_FORM_LIMITS.phoneMaxLength + 1),
			password: 'short',
			// Simulates a tampered payload; runtime validation must reject ADMIN.
			role: 'ADMIN' as unknown as CreateEmployeeFormValues['role'],
			locationId: 'not-a-uuid',
		});
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.errors).toEqual({
				employeeCode: 'Enter an employee code.',
				name: 'Name must be between 2 and 100 characters.',
				email: 'Enter a valid email address.',
				phone: 'Phone number must be at most 32 characters.',
				password: 'Password must be between 8 and 128 characters.',
				role: 'Select a role.',
				locationId: 'Select a valid location.',
			});
		}
	});
});
