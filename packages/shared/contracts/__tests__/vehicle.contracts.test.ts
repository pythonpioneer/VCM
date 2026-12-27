import { describe, expect, it } from 'vitest';
import { parseVehicleListResponse } from '../vehicle.ts';
import { canViewVehicles } from '../vehicle-access.ts';

const validVehicle = {
	id: '33333333-3333-4333-8333-333333333333',
	vehicleCode: 'V-001',
	chassisNumber: 'CH-001',
	engineNumber: null,
	registrationNumber: 'KA01AB1234',
	brand: 'Honda',
	model: 'City',
	variant: null,
	color: 'White',
	status: 'PROCURED',
	procurementLocationId: '22222222-2222-4222-8222-222222222222',
	procurementLocationName: 'Warehouse Gurgaon',
	registeredById: '11111111-1111-4111-8111-111111111111',
	registeredByPersonName: 'Priya Sharma',
	currentLocationId: '22222222-2222-4222-8222-222222222222',
	currentLocationName: 'Warehouse Gurgaon',
	currentCustodianId: null,
	currentCustodianName: null,
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('vehicle access', () => {
	it('allows operational roles and excludes runner/viewer', () => {
		expect(canViewVehicles('ADMIN')).toBe(true);
		expect(canViewVehicles('OPERATIONS_MANAGER')).toBe(true);
		expect(canViewVehicles('WAREHOUSE_EMPLOYEE')).toBe(true);
		expect(canViewVehicles('WORKSHOP_EMPLOYEE')).toBe(true);
		expect(canViewVehicles('SHOWROOM_EMPLOYEE')).toBe(true);
		expect(canViewVehicles('RUNNER')).toBe(false);
		expect(canViewVehicles('VIEWER')).toBe(false);
	});
});

describe('vehicle list contract', () => {
	it('parses valid responses', () => {
		expect(parseVehicleListResponse({ vehicles: [validVehicle], total: 1 })).toEqual({
			vehicles: [validVehicle],
			total: 1,
		});
	});

	it('rejects malformed responses', () => {
		expect(parseVehicleListResponse({ vehicles: [], total: -1 })).toBeNull();
		expect(parseVehicleListResponse({ vehicles: [{ id: 'x' }], total: 1 })).toBeNull();
		expect(parseVehicleListResponse({ total: 0 })).toBeNull();
	});
});
