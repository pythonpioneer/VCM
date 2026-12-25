import { EmployeeRole } from '@vcm/database/client';
import { Permission } from './permissions.js';

export const rolePermissions = {
	[EmployeeRole.ADMIN]: [
		Permission.EMPLOYEE_READ_SELF,
		Permission.EMPLOYEE_READ_ANY,
		Permission.EMPLOYEE_CREATE,
		Permission.EMPLOYEE_UPDATE_ANY,
		Permission.EMPLOYEE_DEACTIVATE,
	],

	[EmployeeRole.OPERATIONS_MANAGER]: [
		Permission.EMPLOYEE_READ_SELF,
		Permission.EMPLOYEE_READ_ANY,
	],

	[EmployeeRole.WAREHOUSE_EMPLOYEE]: [Permission.EMPLOYEE_READ_SELF],

	[EmployeeRole.RUNNER]: [Permission.EMPLOYEE_READ_SELF],

	[EmployeeRole.WORKSHOP_EMPLOYEE]: [Permission.EMPLOYEE_READ_SELF],

	[EmployeeRole.SHOWROOM_EMPLOYEE]: [Permission.EMPLOYEE_READ_SELF],

	[EmployeeRole.VIEWER]: [Permission.EMPLOYEE_READ_SELF],
} satisfies Record<EmployeeRole, readonly Permission[]>;
