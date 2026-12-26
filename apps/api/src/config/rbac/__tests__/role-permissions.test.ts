import { EmployeeRole } from '@vcm/database/client';
import { describe, expect, it } from 'vitest';
import { Permission } from '../permissions.ts';
import { hasPermission } from '../role-permissions.ts';

describe('RBAC role permissions', () => {
	it('should allow only ADMIN to read all employees', () => {
		for (const role of Object.values(EmployeeRole)) {
			expect(hasPermission(role, Permission.EMPLOYEE_READ_ANY)).toBe(
				role === EmployeeRole.ADMIN,
			);
		}
	});
});
