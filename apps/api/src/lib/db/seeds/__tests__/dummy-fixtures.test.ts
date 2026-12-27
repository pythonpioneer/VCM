import { type EmployeeRole, LocationType, VehicleStatus } from '@vcm/database/client';
import { describe, expect, it } from 'vitest';
import { DUMMY_EMPLOYEES } from '../dummy-employees.fixtures.ts';
import { DUMMY_LOCATIONS } from '../dummy-locations.fixtures.ts';
import { DUMMY_VEHICLES } from '../dummy-vehicles.fixtures.ts';

const EXPECTED_ROLE_COUNTS: Record<EmployeeRole, number> = {
	ADMIN: 1,
	OPERATIONS_MANAGER: 4,
	WAREHOUSE_EMPLOYEE: 4,
	WORKSHOP_EMPLOYEE: 4,
	SHOWROOM_EMPLOYEE: 4,
	RUNNER: 4,
	VIEWER: 4,
};

describe('dummy seed fixtures', () => {
	it('keeps location codes unique and covers operational location types', () => {
		const codes = DUMMY_LOCATIONS.map((location) => location.code);
		expect(new Set(codes).size).toBe(codes.length);
		expect(DUMMY_LOCATIONS).toHaveLength(7);

		const types = new Set(DUMMY_LOCATIONS.map((location) => location.type));
		expect(types).toEqual(
			new Set([
				LocationType.PROCUREMENT_POINT,
				LocationType.YARD,
				LocationType.WAREHOUSE,
				LocationType.WORKSHOP,
				LocationType.STORE,
			]),
		);
	});

	it('keeps employee codes and emails unique', () => {
		const codes = DUMMY_EMPLOYEES.map((employee) => employee.employeeCode);
		const emails = DUMMY_EMPLOYEES.map((employee) => employee.email);

		expect(new Set(codes).size).toBe(codes.length);
		expect(new Set(emails).size).toBe(emails.length);
	});

	it('only references seeded dummy locations', () => {
		const locationCodes = new Set(DUMMY_LOCATIONS.map((location) => location.code));

		for (const employee of DUMMY_EMPLOYEES) {
			if (employee.locationCode !== undefined) {
				expect(locationCodes.has(employee.locationCode), employee.employeeCode).toBe(true);
			}
		}
	});

	it('matches the expected role distribution and location assignments', () => {
		const counts: Record<EmployeeRole, number> = {
			ADMIN: 0,
			OPERATIONS_MANAGER: 0,
			WAREHOUSE_EMPLOYEE: 0,
			RUNNER: 0,
			WORKSHOP_EMPLOYEE: 0,
			SHOWROOM_EMPLOYEE: 0,
			VIEWER: 0,
		};

		for (const employee of DUMMY_EMPLOYEES) {
			counts[employee.role] += 1;
		}

		expect(DUMMY_EMPLOYEES).toHaveLength(25);
		expect(counts).toEqual(EXPECTED_ROLE_COUNTS);

		const locationByCode: ReadonlyMap<string, string | undefined> = new Map(
			DUMMY_EMPLOYEES.map((employee) => [employee.employeeCode, employee.locationCode]),
		);
		expect(locationByCode.get('ADM-001')).toBe('PROC-GGN');
		expect(locationByCode.get('OM-001')).toBe('PROC-GGN');
		expect(locationByCode.get('WH-001')).toBe('WH-GGN');
		expect(locationByCode.get('WH-003')).toBe('WH-NCR');
		expect(locationByCode.get('WS-001')).toBe('WS-GGN');
		expect(locationByCode.get('SR-001')).toBe('ST-GGN');
		expect(locationByCode.get('SR-003')).toBe('ST-NCR');
		expect(locationByCode.get('VW-001')).toBe('PROC-GGN');
		for (const runnerCode of ['RN-001', 'RN-002', 'RN-003', 'RN-004']) {
			expect(locationByCode.get(runnerCode)).toBeUndefined();
		}
	});

	it('keeps vehicle codes/identifiers unique and references seeded locations/employees', () => {
		const codes = DUMMY_VEHICLES.map((vehicle) => vehicle.vehicleCode);
		const chassis = DUMMY_VEHICLES.map((vehicle) => vehicle.chassisNumber);
		const engines = DUMMY_VEHICLES.map((vehicle) => vehicle.engineNumber);
		const registrations = DUMMY_VEHICLES.map((vehicle) => vehicle.registrationNumber);
		const locationCodes = new Set(DUMMY_LOCATIONS.map((location) => location.code));
		const employeeCodes = new Set(DUMMY_EMPLOYEES.map((employee) => employee.employeeCode));

		expect(DUMMY_VEHICLES).toHaveLength(10);
		expect(new Set(codes).size).toBe(codes.length);
		expect(new Set(chassis).size).toBe(chassis.length);
		expect(new Set(engines).size).toBe(engines.length);
		expect(new Set(registrations).size).toBe(registrations.length);

		for (const vehicle of DUMMY_VEHICLES) {
			expect(locationCodes.has(vehicle.procurementLocationCode), vehicle.vehicleCode).toBe(
				true,
			);
			expect(employeeCodes.has(vehicle.registeredByEmployeeCode), vehicle.vehicleCode).toBe(
				true,
			);
			const currentLocationCode =
				'currentLocationCode' in vehicle ? vehicle.currentLocationCode : undefined;
			if (currentLocationCode !== undefined) {
				expect(locationCodes.has(currentLocationCode), vehicle.vehicleCode).toBe(true);
			}
			const currentCustodianEmployeeCode =
				'currentCustodianEmployeeCode' in vehicle
					? vehicle.currentCustodianEmployeeCode
					: undefined;
			if (currentCustodianEmployeeCode !== undefined) {
				expect(employeeCodes.has(currentCustodianEmployeeCode), vehicle.vehicleCode).toBe(
					true,
				);
			}
			// Custody invariant: never both location and employee custodian.
			expect(
				currentLocationCode !== undefined && currentCustodianEmployeeCode !== undefined,
				`${vehicle.vehicleCode} must not have both custodians`,
			).toBe(false);
			expect(Object.values(VehicleStatus)).toContain(vehicle.status);
		}
	});
});
