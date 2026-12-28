export const Permission = {
	// Employee management
	EMPLOYEE_READ_SELF: 'employee:read:self',
	EMPLOYEE_READ_ANY: 'employee:read:any',
	EMPLOYEE_CREATE: 'employee:create',
	EMPLOYEE_UPDATE_ANY: 'employee:update:any',
	EMPLOYEE_DEACTIVATE: 'employee:deactivate',

	// Vehicle management
	VEHICLE_CREATE: 'vehicle:create',
	VEHICLE_READ_ANY: 'vehicle:read:any',
	VEHICLE_READ: 'vehicle:read',
	VEHICLE_READ_LOCATION: 'vehicle:read:location',
	VEHICLE_QR_READ: 'vehicle:qr:read',
	VEHICLE_UPDATE: 'vehicle:update',
	VEHICLE_READ_HISTORY: 'vehicle:read:history',

	// QR payloads
	QR_READ: 'qr:read',

	// Custody management
	CUSTODY_TRANSFER: 'custody:transfer',
	CUSTODY_ACCEPT: 'custody:accept',
	CUSTODY_READ_ANY: 'custody:read:any',
	CUSTODY_READ_LOCATION: 'custody:read:location',

	// Location management
	LOCATION_READ_ANY: 'location:read:any',
	LOCATION_CREATE: 'location:create',
	LOCATION_UPDATE: 'location:update',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];
