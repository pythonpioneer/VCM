export const Permission = {
	EMPLOYEE_READ_SELF: 'employee:read:self',
	EMPLOYEE_READ_ANY: 'employee:read:any',
	EMPLOYEE_CREATE: 'employee:create',
	EMPLOYEE_UPDATE_ANY: 'employee:update:any',
	EMPLOYEE_DEACTIVATE: 'employee:deactivate',

	VEHICLE_CREATE: 'vehicle:create',
	VEHICLE_READ_ANY: 'vehicle:read:any',
	CUSTODY_TRANSFER: 'custody:transfer',
	CUSTODY_ACCEPT: 'custody:accept',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];
