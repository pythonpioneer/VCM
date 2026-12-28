import { EmployeeRole } from '@vcm/database/client';
import { Permission } from './permissions.ts';

export const rolePermissions: Record<EmployeeRole, readonly Permission[]> = {
	[EmployeeRole.ADMIN]: [
		// Employee
		Permission.EMPLOYEE_READ_SELF,
		Permission.EMPLOYEE_READ_ANY,
		Permission.EMPLOYEE_CREATE,
		Permission.EMPLOYEE_UPDATE_ANY,
		Permission.EMPLOYEE_DEACTIVATE,

		// Vehicle
		Permission.VEHICLE_CREATE,
		Permission.VEHICLE_UPDATE,
		Permission.VEHICLE_READ_ANY,
		Permission.VEHICLE_READ_LOCATION,
		Permission.VEHICLE_READ_HISTORY,
		Permission.VEHICLE_QR_READ,

		// QR payloads
		Permission.QR_READ,

		// Custody
		Permission.CUSTODY_TRANSFER,
		Permission.CUSTODY_ACCEPT,
		Permission.CUSTODY_READ_ANY,
		Permission.CUSTODY_READ_LOCATION,

		// Location
		Permission.LOCATION_READ_ANY,
		Permission.LOCATION_CREATE,
		Permission.LOCATION_UPDATE,
	],

	[EmployeeRole.OPERATIONS_MANAGER]: [
		// Employee
		Permission.EMPLOYEE_READ_SELF,
		Permission.EMPLOYEE_READ_ANY,

		// Vehicle
		Permission.VEHICLE_CREATE,
		Permission.VEHICLE_UPDATE,
		Permission.VEHICLE_READ_ANY,
		Permission.VEHICLE_READ_LOCATION,
		Permission.VEHICLE_READ_HISTORY,
		Permission.VEHICLE_QR_READ,

		// QR payloads
		Permission.QR_READ,

		// Custody
		Permission.CUSTODY_TRANSFER,
		Permission.CUSTODY_ACCEPT,
		Permission.CUSTODY_READ_ANY,
		Permission.CUSTODY_READ_LOCATION,

		// Location
		Permission.LOCATION_READ_ANY,
	],

	[EmployeeRole.WAREHOUSE_EMPLOYEE]: [
		Permission.EMPLOYEE_READ_SELF,

		Permission.VEHICLE_READ_LOCATION,
		Permission.VEHICLE_READ_HISTORY,

		Permission.CUSTODY_TRANSFER,
		Permission.CUSTODY_ACCEPT,
		Permission.CUSTODY_READ_LOCATION,

		Permission.LOCATION_READ_ANY,
	],

	[EmployeeRole.RUNNER]: [
		Permission.EMPLOYEE_READ_SELF,

		Permission.VEHICLE_READ_LOCATION,
		Permission.VEHICLE_READ_HISTORY,

		Permission.CUSTODY_TRANSFER,
		Permission.CUSTODY_ACCEPT,
		Permission.CUSTODY_READ_LOCATION,

		Permission.LOCATION_READ_ANY,
	],

	[EmployeeRole.WORKSHOP_EMPLOYEE]: [
		Permission.EMPLOYEE_READ_SELF,

		Permission.VEHICLE_READ_LOCATION,
		Permission.VEHICLE_READ_HISTORY,

		Permission.CUSTODY_TRANSFER,
		Permission.CUSTODY_ACCEPT,
		Permission.CUSTODY_READ_LOCATION,

		Permission.LOCATION_READ_ANY,
	],

	[EmployeeRole.SHOWROOM_EMPLOYEE]: [
		Permission.EMPLOYEE_READ_SELF,

		Permission.VEHICLE_READ_LOCATION,
		Permission.VEHICLE_READ_HISTORY,

		Permission.CUSTODY_TRANSFER,
		Permission.CUSTODY_ACCEPT,
		Permission.CUSTODY_READ_LOCATION,

		Permission.LOCATION_READ_ANY,
	],

	[EmployeeRole.VIEWER]: [
		Permission.EMPLOYEE_READ_SELF,

		Permission.VEHICLE_READ_LOCATION,
		Permission.VEHICLE_READ_HISTORY,

		Permission.CUSTODY_READ_LOCATION,

		Permission.LOCATION_READ_ANY,
	],
};

export function hasPermission(role: EmployeeRole, permission: Permission): boolean {
	return rolePermissions[role].includes(permission);
}

export function getPermissions(role: EmployeeRole): readonly Permission[] {
	return rolePermissions[role];
}
