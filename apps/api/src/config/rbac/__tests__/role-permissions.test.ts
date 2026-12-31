import { EmployeeRole } from '@vcm/database/client';
import { describe, expect, it } from 'vitest';
import { Permission } from '../permissions.ts';
import { hasPermission } from '../role-permissions.ts';

describe('RBAC role permissions', () => {
	it('allows ADMIN and OPERATIONS_MANAGER to read all employees', () => {
		for (const role of Object.values(EmployeeRole)) {
			const canReadAny = hasPermission(role, Permission.EMPLOYEE_READ_ANY);
			expect(canReadAny).toBe(
				role === EmployeeRole.ADMIN || role === EmployeeRole.OPERATIONS_MANAGER,
			);
		}
	});

	it('allows only ADMIN to create employees', () => {
		for (const role of Object.values(EmployeeRole)) {
			expect(hasPermission(role, Permission.EMPLOYEE_CREATE)).toBe(
				role === EmployeeRole.ADMIN,
			);
		}
	});
});
