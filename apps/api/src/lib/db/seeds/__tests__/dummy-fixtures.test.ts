import {
	CustodyType,
	type EmployeeRole,
	HandoverMedium,
	LocationType,
	VehicleStatus,
} from '@vcm/database/client';
import { HANDOVER_TTL_SECONDS, normalizeRegistrationNumber } from '@vcm/shared/contracts';
import { describe, expect, it } from 'vitest';
import { deriveVehicleStatusForLocationType } from '#/modules/custody/custody.service.ts';
import { DUMMY_ACCEPTED_HANDOVERS } from '../dummy-custody.fixtures.ts';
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
		const custodianCodes = new Map<string, string>();

		for (const vehicle of DUMMY_VEHICLES) {
			expect(locationCodes.has(vehicle.procurementLocationCode), vehicle.vehicleCode).toBe(
				true,
			);
			expect(employeeCodes.has(vehicle.registeredByEmployeeCode), vehicle.vehicleCode).toBe(
				true,
			);
			const registrant = DUMMY_EMPLOYEES.find(
				(employee) => employee.employeeCode === vehicle.registeredByEmployeeCode,
			);
			expect(
				registrant?.role === 'ADMIN' ||
					registrant?.locationCode === vehicle.procurementLocationCode,
				`${vehicle.vehicleCode} registrant should be admin or at procurement location`,
			).toBe(true);
			expect(
				normalizeRegistrationNumber(vehicle.registrationNumber),
				`${vehicle.vehicleCode} registration number`,
			).toBe(vehicle.registrationNumber);

			const currentLocationCode = vehicle.currentLocationCode;
			if (currentLocationCode !== undefined) {
				expect(locationCodes.has(currentLocationCode), vehicle.vehicleCode).toBe(true);
			}
			const currentCustodianEmployeeCode = vehicle.currentCustodianEmployeeCode;
			if (currentCustodianEmployeeCode !== undefined) {
				expect(employeeCodes.has(currentCustodianEmployeeCode), vehicle.vehicleCode).toBe(
					true,
				);
				const custodian = DUMMY_EMPLOYEES.find(
					(employee) => employee.employeeCode === currentCustodianEmployeeCode,
				);
				expect(custodian?.role, `${vehicle.vehicleCode} custodian role`).toBe('RUNNER');
				const previousVehicle = custodianCodes.get(currentCustodianEmployeeCode);
				expect(
					previousVehicle,
					`${currentCustodianEmployeeCode} cannot hold multiple vehicles`,
				).toBeUndefined();
				custodianCodes.set(currentCustodianEmployeeCode, vehicle.vehicleCode);
			}

			// DB invariant: sold vehicles have no custody; all others have exactly one holder.
			const hasLocation = currentLocationCode !== undefined;
			const hasCustodian = currentCustodianEmployeeCode !== undefined;
			expect(hasLocation && hasCustodian, `${vehicle.vehicleCode} has both custodians`).toBe(
				false,
			);
			expect(vehicle.status, `${vehicle.vehicleCode} status`).not.toBeUndefined();
			if (vehicle.status === VehicleStatus.SOLD) {
				expect(hasLocation || hasCustodian, `${vehicle.vehicleCode} sold custody`).toBe(
					false,
				);
			} else {
				expect(
					hasLocation || hasCustodian,
					`${vehicle.vehicleCode} must have one custodian`,
				).toBe(true);
			}
			expect(Object.values(VehicleStatus)).toContain(vehicle.status);
		}
	});

	it('seeds accepted handovers that explain each moved vehicle state', () => {
		const vehicleByCode = new Map(
			DUMMY_VEHICLES.map((vehicle) => [vehicle.vehicleCode, vehicle]),
		);
		const locationCodes = new Set(DUMMY_LOCATIONS.map((location) => location.code));
		const employeeByCode = new Map(
			DUMMY_EMPLOYEES.map((employee) => [employee.employeeCode, employee]),
		);
		const handoverByVehicle = new Map(
			DUMMY_ACCEPTED_HANDOVERS.map((entry) => [entry.vehicleCode, entry]),
		);

		expect(new Set(handoverByVehicle.keys()).size).toBe(DUMMY_ACCEPTED_HANDOVERS.length);

		for (const entry of DUMMY_ACCEPTED_HANDOVERS) {
			const vehicle = vehicleByCode.get(entry.vehicleCode);
			expect(vehicle, entry.vehicleCode).toBeDefined();
			if (vehicle === undefined) continue;

			expect(entry.fromLocationCode, entry.vehicleCode).toBe(vehicle.procurementLocationCode);
			expect(locationCodes.has(entry.fromLocationCode), entry.vehicleCode).toBe(true);
			expect(locationCodes.has(entry.targetLocationCode), entry.vehicleCode).toBe(true);
			expect(entry.targetLocationCode, entry.vehicleCode).not.toBe(entry.fromLocationCode);
			expect(entry.fromStatus, entry.vehicleCode).toBe(VehicleStatus.PROCURED);
			expect(entry.toStatus, entry.vehicleCode).toBe(vehicle.status);

			const initiator = employeeByCode.get(entry.initiatedByEmployeeCode);
			const responder = employeeByCode.get(entry.respondedByEmployeeCode);
			expect(initiator, `${entry.vehicleCode} initiator`).toBeDefined();
			expect(responder, `${entry.vehicleCode} responder`).toBeDefined();
			expect(['ADMIN', 'OPERATIONS_MANAGER'], entry.vehicleCode).toContain(initiator?.role);

			const createdAt = Date.parse(entry.createdAt);
			const respondedAt = Date.parse(entry.respondedAt);
			expect(Number.isNaN(createdAt), entry.vehicleCode).toBe(false);
			expect(Number.isNaN(respondedAt), entry.vehicleCode).toBe(false);
			expect(respondedAt, entry.vehicleCode).toBeGreaterThanOrEqual(createdAt);

			const currentLocationCode = vehicle.currentLocationCode;
			const currentCustodianEmployeeCode = vehicle.currentCustodianEmployeeCode;

			if (entry.medium === HandoverMedium.RUNNER) {
				expect(entry.toType, entry.vehicleCode).toBe(CustodyType.EMPLOYEE);
				expect(entry.toEmployeeCode, entry.vehicleCode).toBe(entry.respondedByEmployeeCode);
				expect(responder?.role, entry.vehicleCode).toBe('RUNNER');
				expect(currentCustodianEmployeeCode, entry.vehicleCode).toBe(entry.toEmployeeCode);
				expect(currentLocationCode, entry.vehicleCode).toBeUndefined();
				expect(respondedAt - createdAt, entry.vehicleCode).toBeLessThanOrEqual(
					HANDOVER_TTL_SECONDS * 1000,
				);
			} else {
				expect(entry.medium, entry.vehicleCode).toBe(HandoverMedium.LOGISTIC_SERVICE);
				expect(entry.toType, entry.vehicleCode).toBe(CustodyType.LOCATION);
				expect(locationCodes.has(entry.toLocationCode), entry.vehicleCode).toBe(true);
				expect(entry.targetLocationCode, entry.vehicleCode).toBe(entry.toLocationCode);
				const destination = DUMMY_LOCATIONS.find(
					(location) => location.code === entry.toLocationCode,
				);
				expect(destination, entry.vehicleCode).toBeDefined();
				if (destination !== undefined) {
					expect(
						deriveVehicleStatusForLocationType(destination.type),
						entry.vehicleCode,
					).toBe(entry.toStatus);
				}
				expect(responder?.locationCode, entry.vehicleCode).toBe(entry.toLocationCode);
				expect(responder?.role, entry.vehicleCode).not.toBe('RUNNER');
				expect(currentLocationCode, entry.vehicleCode).toBe(entry.toLocationCode);
				expect(currentCustodianEmployeeCode, entry.vehicleCode).toBeUndefined();
			}
		}
	});
});
