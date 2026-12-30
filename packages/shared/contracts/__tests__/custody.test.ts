import { describe, expect, it } from 'vitest';
import {
	buildAcceptHandoverRequest,
	buildCreateHandoverRequest,
	buildDropoffHandoverRequest,
	canAccessCustody,
	canDispatchCustody,
	canDropoffVehicle,
	canPickupVehicle,
	canReceiveCustody,
	formatHandoverCountdown,
	getCustodyErrorMessage,
	getEligibleDestinations,
	HANDOVER_TTL_SECONDS,
	isDispatchEligibleVehicle,
	isHandoverExpired,
	isUuidString,
	normalizeScannedId,
	parseDispatchVehicleIdentifier,
	parseHandover,
	parseHandoverResponse,
} from '../custody.ts';
import type { LocationListItem } from '../location.ts';
import { EMPLOYEE_ROLES } from '../roles.ts';
import type { VehicleListItem } from '../vehicle.ts';

const VEHICLE_ID = '11111111-1111-4111-8111-111111111111';
const RUNNER_ID = '22222222-2222-4222-8222-222222222222';
const SOURCE_ID = '33333333-3333-4333-8333-333333333333';
const DESTINATION_ID = '44444444-4444-4444-8444-444444444444';
const EMPLOYEE_ID = '55555555-5555-4555-8555-555555555555';

const validHandover = {
	id: '66666666-6666-4666-8666-666666666666',
	vehicleId: VEHICLE_ID,
	status: 'PENDING',
	medium: 'RUNNER',
	logisticServiceVehicleNumber: null,
	fromType: 'LOCATION',
	fromLocationId: SOURCE_ID,
	fromEmployeeId: null,
	toType: 'EMPLOYEE',
	toLocationId: null,
	toEmployeeId: RUNNER_ID,
	targetLocationId: DESTINATION_ID,
	initiatedById: EMPLOYEE_ID,
	respondedById: null,
	remarks: 'Handle with care',
	expiresAt: '2026-01-01T00:10:00.000Z',
	createdAt: '2026-01-01T00:00:00.000Z',
	respondedAt: null,
};

const validLocation = (overrides: Partial<LocationListItem> = {}): LocationListItem => ({
	id: DESTINATION_ID,
	code: 'WH-GGN',
	name: 'Warehouse Gurgaon',
	type: 'WAREHOUSE',
	isActive: true,
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
	...overrides,
});

const validVehicle = (overrides: Partial<VehicleListItem> = {}): VehicleListItem => ({
	id: VEHICLE_ID,
	vehicleCode: 'VEH-001',
	chassisNumber: 'CHASSIS001',
	engineNumber: null,
	registrationNumber: null,
	brand: 'Honda',
	model: 'Activa',
	variant: null,
	color: null,
	status: 'IN_INVENTORY',
	procurementLocationId: SOURCE_ID,
	procurementLocationName: 'Warehouse Delhi',
	registeredById: EMPLOYEE_ID,
	registeredByPersonName: 'Priya Sharma',
	currentLocationId: SOURCE_ID,
	currentLocationName: 'Warehouse Delhi',
	currentCustodianId: null,
	currentCustodianName: null,
	createdAt: '2026-01-01T00:00:00.000Z',
	updatedAt: '2026-01-01T00:00:00.000Z',
	...overrides,
});

describe('custody response parser', () => {
	it('parses a valid handover and envelope', () => {
		expect(parseHandover(validHandover)).toEqual(validHandover);
		expect(parseHandoverResponse({ success: true, data: validHandover })).toEqual(
			validHandover,
		);
	});

	it('accepts a logistic handover without expiry', () => {
		const logistic = {
			...validHandover,
			medium: 'LOGISTIC_SERVICE',
			logisticServiceVehicleNumber: 'DL-01-AB-1234',
			toType: 'LOCATION',
			toLocationId: DESTINATION_ID,
			toEmployeeId: null,
			expiresAt: null,
		};
		expect(parseHandover(logistic)).toEqual(logistic);
	});

	it('rejects malformed payloads', () => {
		expect(parseHandover(null)).toBeNull();
		expect(parseHandover('handover')).toBeNull();
		expect(parseHandover([])).toBeNull();
		expect(parseHandoverResponse(null)).toBeNull();
		expect(parseHandoverResponse({ success: false, data: validHandover })).toBeNull();
		expect(parseHandoverResponse({ success: true })).toBeNull();
		expect(parseHandover({ ...validHandover, status: 'LOST' })).toBeNull();
		expect(parseHandover({ ...validHandover, medium: 'DRONE' })).toBeNull();
		expect(parseHandover({ ...validHandover, vehicleId: 'VEH-001' })).toBeNull();
		expect(parseHandover({ ...validHandover, fromEmployeeId: 42 })).toBeNull();
		expect(parseHandover({ ...validHandover, createdAt: 'not-a-date' })).toBeNull();
		expect(parseHandover({ ...validHandover, expiresAt: 'soon' })).toBeNull();
		const { remarks: _omitted, ...missingRemarks } = validHandover;
		expect(parseHandover(missingRemarks)).toBeNull();
	});
});

describe('custody role access helpers', () => {
	it('matches the custody role matrix for every role', () => {
		const matrix: Record<string, [boolean, boolean, boolean, boolean, boolean]> = {
			ADMIN: [true, true, true, false, false],
			OPERATIONS_MANAGER: [true, true, true, false, false],
			WAREHOUSE_EMPLOYEE: [true, true, true, false, false],
			WORKSHOP_EMPLOYEE: [true, true, true, false, false],
			SHOWROOM_EMPLOYEE: [true, true, true, false, false],
			RUNNER: [true, false, false, true, true],
			VIEWER: [false, false, false, false, false],
		};

		for (const role of EMPLOYEE_ROLES) {
			const [access, dispatch, receive, pickup, dropoff] = matrix[role] ?? [];
			expect(canAccessCustody(role)).toBe(access);
			expect(canDispatchCustody(role)).toBe(dispatch);
			expect(canReceiveCustody(role)).toBe(receive);
			expect(canPickupVehicle(role)).toBe(pickup);
			expect(canDropoffVehicle(role)).toBe(dropoff);
		}
	});
});

describe('scanned ID handling', () => {
	it('accepts only plain UUID payloads after trimming', () => {
		expect(normalizeScannedId(`  ${VEHICLE_ID}  `)).toBe(VEHICLE_ID);
		expect(normalizeScannedId(VEHICLE_ID.toUpperCase())).toBe(VEHICLE_ID);
		expect(normalizeScannedId('VEH-001')).toBeNull();
		expect(normalizeScannedId(`${VEHICLE_ID}-extra`)).toBeNull();
		expect(normalizeScannedId('')).toBeNull();
		expect(normalizeScannedId(null)).toBeNull();
		expect(normalizeScannedId(undefined)).toBeNull();
		expect(isUuidString(VEHICLE_ID)).toBe(true);
		expect(isUuidString(42)).toBe(false);
	});
});

describe('dispatch vehicle identifier parsing', () => {
	it('distinguishes QR UUIDs from alphanumeric RC numbers', () => {
		expect(parseDispatchVehicleIdentifier(` ${VEHICLE_ID.toUpperCase()} `)).toEqual({
			kind: 'vehicleId',
			value: VEHICLE_ID,
		});
		expect(parseDispatchVehicleIdentifier(' ka01ab1234 ')).toEqual({
			kind: 'registrationNumber',
			value: 'KA01AB1234',
		});
		expect(parseDispatchVehicleIdentifier('KA-01-AB-1234')).toBeNull();
		expect(parseDispatchVehicleIdentifier('KA 01 AB 1234')).toBeNull();
		expect(parseDispatchVehicleIdentifier('AB')).toBeNull();
		expect(parseDispatchVehicleIdentifier('')).toBeNull();
	});
});

describe('dispatch request builder', () => {
	it('builds a runner dispatch omitting logistic fields and blank remarks', () => {
		const result = buildCreateHandoverRequest({
			vehicleIdentifier: ` ${VEHICLE_ID} `,
			destinationLocationId: DESTINATION_ID,
			medium: 'RUNNER',
			runnerId: RUNNER_ID,
			logisticServiceVehicleNumber: 'stale-number',
			remarks: '   ',
		});
		expect(result).toEqual({
			ok: true,
			data: {
				vehicleId: VEHICLE_ID,
				destinationLocationId: DESTINATION_ID,
				runnerId: RUNNER_ID,
			},
		});
	});

	it('builds a logistic dispatch with trimmed values and remarks', () => {
		const result = buildCreateHandoverRequest({
			vehicleIdentifier: VEHICLE_ID,
			destinationLocationId: DESTINATION_ID,
			medium: 'LOGISTIC_SERVICE',
			runnerId: RUNNER_ID,
			logisticServiceVehicleNumber: '  DL-01-AB-1234  ',
			remarks: '  fragile  ',
		});
		expect(result).toEqual({
			ok: true,
			data: {
				vehicleId: VEHICLE_ID,
				destinationLocationId: DESTINATION_ID,
				medium: 'LOGISTIC_SERVICE',
				logisticServiceVehicleNumber: 'DL-01-AB-1234',
				remarks: 'fragile',
			},
		});
	});

	it('builds a dispatch by RC number instead of vehicle UUID', () => {
		const result = buildCreateHandoverRequest({
			vehicleIdentifier: '  ka01ab1234  ',
			destinationLocationId: DESTINATION_ID,
			medium: 'RUNNER',
			runnerId: RUNNER_ID,
			logisticServiceVehicleNumber: '',
			remarks: '',
		});
		expect(result).toEqual({
			ok: true,
			data: {
				registrationNumber: 'KA01AB1234',
				destinationLocationId: DESTINATION_ID,
				runnerId: RUNNER_ID,
			},
		});
	});

	it('rejects non-alphanumeric RC numbers in dispatch input', () => {
		for (const identifier of ['KA-01-AB-1234', 'KA 01 AB 1234', 'KA01@1234', 'AB']) {
			const result = buildCreateHandoverRequest({
				vehicleIdentifier: identifier,
				destinationLocationId: DESTINATION_ID,
				medium: 'RUNNER',
				runnerId: RUNNER_ID,
				logisticServiceVehicleNumber: '',
				remarks: '',
			});
			expect(result.ok).toBe(false);
			if (!result.ok) {
				expect(result.errors.vehicleIdentifier).toBeDefined();
			}
		}
	});

	it('rejects invalid dispatch forms field by field', () => {
		const result = buildCreateHandoverRequest(
			{
				vehicleIdentifier: 'VEH-001',
				destinationLocationId: SOURCE_ID,
				medium: 'RUNNER',
				runnerId: '',
				logisticServiceVehicleNumber: '',
				remarks: 'x'.repeat(501),
			},
			{ sourceLocationId: SOURCE_ID },
		);
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.errors.vehicleIdentifier).toBeDefined();
			expect(result.errors.destinationLocationId).toBeDefined();
			expect(result.errors.runnerId).toBeDefined();
			expect(result.errors.remarks).toBeDefined();
		}

		const logistic = buildCreateHandoverRequest({
			vehicleIdentifier: VEHICLE_ID,
			destinationLocationId: DESTINATION_ID,
			medium: 'LOGISTIC_SERVICE',
			runnerId: '',
			logisticServiceVehicleNumber: '   ',
			remarks: '',
		});
		expect(logistic.ok).toBe(false);
		if (!logistic.ok) {
			expect(logistic.errors.logisticServiceVehicleNumber).toBeDefined();
			expect(logistic.errors.runnerId).toBeUndefined();
		}
	});

	it('builds accept and dropoff requests with UUID validation', () => {
		expect(buildAcceptHandoverRequest(VEHICLE_ID)).toEqual({
			ok: true,
			data: { vehicleId: VEHICLE_ID },
		});
		expect(buildAcceptHandoverRequest('bike-1').ok).toBe(false);
		expect(buildDropoffHandoverResult(DESTINATION_ID)).toEqual({
			ok: true,
			data: { locationId: DESTINATION_ID },
		});
		expect(buildDropoffHandoverResult('').ok).toBe(false);
	});
});

function buildDropoffHandoverResult(locationId: string) {
	return buildDropoffHandoverRequest(locationId);
}

describe('destination and vehicle eligibility', () => {
	it('excludes inactive, customer, and source locations from destinations', () => {
		const destinations = getEligibleDestinations(
			[
				validLocation(),
				validLocation({ id: SOURCE_ID, code: 'WH-DEL' }),
				validLocation({ id: EMPLOYEE_ID, type: 'CUSTOMER', code: 'CUS-1' }),
				validLocation({ id: RUNNER_ID, isActive: false, code: 'WH-OFF' }),
			],
			SOURCE_ID,
		);
		expect(destinations.map((location) => location.id)).toEqual([DESTINATION_ID]);
	});

	it('only allows location-held, unsold vehicles for dispatch', () => {
		const vehicle = validVehicle();
		expect(isDispatchEligibleVehicle(vehicle, { role: 'ADMIN', locationId: null })).toBe(true);
		expect(
			isDispatchEligibleVehicle(vehicle, {
				role: 'WAREHOUSE_EMPLOYEE',
				locationId: SOURCE_ID,
			}),
		).toBe(true);
		expect(
			isDispatchEligibleVehicle(vehicle, {
				role: 'WAREHOUSE_EMPLOYEE',
				locationId: DESTINATION_ID,
			}),
		).toBe(false);
		expect(
			isDispatchEligibleVehicle(validVehicle({ status: 'SOLD' }), {
				role: 'ADMIN',
				locationId: null,
			}),
		).toBe(false);
		expect(
			isDispatchEligibleVehicle(validVehicle({ currentCustodianId: RUNNER_ID }), {
				role: 'ADMIN',
				locationId: null,
			}),
		).toBe(false);
		expect(
			isDispatchEligibleVehicle(validVehicle({ currentLocationId: null }), {
				role: 'ADMIN',
				locationId: null,
			}),
		).toBe(false);
	});
});

describe('handover countdown', () => {
	it('formats remaining time and detects expiry', () => {
		const now = Date.parse('2026-01-01T00:00:00.000Z');
		const expiresAt = new Date(now + HANDOVER_TTL_SECONDS * 1000).toISOString();
		expect(formatHandoverCountdown(expiresAt, now)).toBe('10m 00s left');
		expect(formatHandoverCountdown(expiresAt, now + 61_000)).toBe('8m 59s left');
		expect(formatHandoverCountdown(expiresAt, now + HANDOVER_TTL_SECONDS * 1000)).toBe(
			'Expired',
		);
		expect(formatHandoverCountdown(null, now)).toBe('No expiry');
		expect(isHandoverExpired(expiresAt, now + HANDOVER_TTL_SECONDS * 1000)).toBe(true);
		expect(isHandoverExpired(null, now)).toBe(false);
	});
});

describe('custody error mapping', () => {
	it('prefers server messages for HTTP errors', () => {
		expect(
			getCustodyErrorMessage(
				{ kind: 'http', status: 409, message: 'Runner already has a vehicle in custody' },
				'dispatch',
			),
		).toBe('Runner already has a vehicle in custody');
	});

	it('explains expiry and warns about uncertain transport outcomes', () => {
		expect(
			getCustodyErrorMessage({ kind: 'http', status: 410, message: '' }, 'accept'),
		).toContain('expired');
		expect(
			getCustodyErrorMessage({ kind: 'timeout', message: 'timed out' }, 'accept'),
		).toContain('may have succeeded');
		expect(
			getCustodyErrorMessage({ kind: 'network', message: 'offline' }, 'dropoff'),
		).toContain('refresh');
		expect(
			getCustodyErrorMessage({ kind: 'invalid-response', message: 'bad json' }, 'dispatch'),
		).toContain('unexpected response');
	});
});
