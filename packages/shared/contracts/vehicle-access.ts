import type { EmployeeRole } from './roles.ts';

export function canViewVehicles(role: EmployeeRole): boolean {
	return (
		role === 'ADMIN' ||
		role === 'OPERATIONS_MANAGER' ||
		role === 'WAREHOUSE_EMPLOYEE' ||
		role === 'WORKSHOP_EMPLOYEE' ||
		role === 'SHOWROOM_EMPLOYEE'
	);
}

export function canCreateVehicles(role: EmployeeRole): boolean {
	return role === 'ADMIN' || role === 'OPERATIONS_MANAGER';
}

/** QR payloads are ADMIN/OM-only on the API (QR_READ). */
export function canGenerateQrCodes(role: EmployeeRole): boolean {
	return role === 'ADMIN' || role === 'OPERATIONS_MANAGER';
}

/** Vehicle custody history is ADMIN/OM-only on the API (VEHICLE_READ_HISTORY). */
export function canReadVehicleHistory(role: EmployeeRole): boolean {
	return role === 'ADMIN' || role === 'OPERATIONS_MANAGER';
}

/** Backward-compatible alias. */
export const canGenerateVehicleQr = canGenerateQrCodes;
