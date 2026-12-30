import { describe, expect, it } from 'vitest';
import {
	EMPTY_CREATE_VEHICLE_FORM,
	normalizeRegistrationNumber,
	parseCreateVehicleForm,
	parseVehicleListResponse,
	parseVehicleQrResponse,
} from '../vehicle.ts';
import { canGenerateVehicleQr, canViewVehicles } from '../vehicle-access.ts';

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

	it('limits QR generation to admin and operations manager', () => {
		expect(canGenerateVehicleQr('ADMIN')).toBe(true);
		expect(canGenerateVehicleQr('OPERATIONS_MANAGER')).toBe(true);
		expect(canGenerateVehicleQr('WAREHOUSE_EMPLOYEE')).toBe(false);
		expect(canGenerateVehicleQr('WORKSHOP_EMPLOYEE')).toBe(false);
		expect(canGenerateVehicleQr('SHOWROOM_EMPLOYEE')).toBe(false);
		expect(canGenerateVehicleQr('RUNNER')).toBe(false);
		expect(canGenerateVehicleQr('VIEWER')).toBe(false);
	});
});

describe('vehicle QR contract', () => {
	it('parses a valid QR payload and normalizes case', () => {
		expect(parseVehicleQrResponse({ qrCode: validVehicle.id })).toEqual({
			qrCode: validVehicle.id,
		});
		expect(parseVehicleQrResponse({ qrCode: validVehicle.id.toUpperCase() })).toEqual({
			qrCode: validVehicle.id,
		});
	});

	it('rejects malformed QR payloads', () => {
		expect(parseVehicleQrResponse(null)).toBeNull();
		expect(parseVehicleQrResponse({})).toBeNull();
		expect(parseVehicleQrResponse({ qrCode: 'VEH-001' })).toBeNull();
		expect(parseVehicleQrResponse({ qrCode: 42 })).toBeNull();
		expect(parseVehicleQrResponse({ qrCode: '' })).toBeNull();
	});
});

describe('registration number validation', () => {
	it('normalizes alphanumeric RC values and rejects punctuation or wrong lengths', () => {
		expect(normalizeRegistrationNumber(' ka01ab1234 ')).toBe('KA01AB1234');
		expect(normalizeRegistrationNumber('HR26DUM1001')).toBe('HR26DUM1001');
		expect(normalizeRegistrationNumber('HR26-DUM-1001')).toBeNull();
		expect(normalizeRegistrationNumber('HR26 DUM 1001')).toBeNull();
		expect(normalizeRegistrationNumber('AB')).toBeNull();
		expect(normalizeRegistrationNumber('A'.repeat(51))).toBeNull();
		expect(normalizeRegistrationNumber('')).toBeNull();
	});

	it('enforces alphanumeric RC numbers when creating a vehicle', () => {
		const valid = parseCreateVehicleForm({
			...EMPTY_CREATE_VEHICLE_FORM,
			vehicleCode: 'VEH-0011',
			chassisNumber: 'DUM-CHASSIS-0011',
			registrationNumber: 'ka01ab1234',
			brand: 'Hero',
			model: 'Splendor',
			procurementLocationId: '22222222-2222-4222-8222-222222222222',
		});
		expect(valid).toMatchObject({
			ok: true,
			data: { registrationNumber: 'KA01AB1234' },
		});

		const invalid = parseCreateVehicleForm({
			...EMPTY_CREATE_VEHICLE_FORM,
			vehicleCode: 'VEH-0012',
			chassisNumber: 'DUM-CHASSIS-0012',
			registrationNumber: 'KA-01-AB-1234',
			brand: 'Hero',
			model: 'Splendor',
			procurementLocationId: '22222222-2222-4222-8222-222222222222',
		});
		expect(invalid.ok).toBe(false);
		if (!invalid.ok) {
			expect(invalid.errors.registrationNumber).toContain('letters and digits only');
		}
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
