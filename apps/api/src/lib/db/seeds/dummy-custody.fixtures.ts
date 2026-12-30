import { CustodyType, HandoverMedium, type VehicleStatus } from '@vcm/database/client';

import type { DummyLocationCode } from './dummy-locations.fixtures.ts';

interface DummyAcceptedHandoverBase {
	readonly vehicleCode: string;
	readonly fromLocationCode: DummyLocationCode;
	readonly targetLocationCode: DummyLocationCode;
	readonly initiatedByEmployeeCode: string;
	readonly respondedByEmployeeCode: string;
	readonly createdAt: string;
	readonly respondedAt: string;
	readonly fromStatus: VehicleStatus;
	readonly toStatus: VehicleStatus;
	readonly remarks?: string;
}

// Logistic arrivals are completed location-to-location handovers. The medium
// check in the database requires an external vehicle number and no expiry.
export interface DummyLogisticHandoverFixture extends DummyAcceptedHandoverBase {
	readonly medium: typeof HandoverMedium.LOGISTIC_SERVICE;
	readonly logisticServiceVehicleNumber: string;
	readonly toType: typeof CustodyType.LOCATION;
	readonly toLocationCode: DummyLocationCode;
	readonly toEmployeeCode?: never;
}

// Accepted runner pickups leave the vehicle with the runner. The target
// location lets the seeded runner complete a normal dropoff at that location.
export interface DummyRunnerPickupFixture extends DummyAcceptedHandoverBase {
	readonly medium: typeof HandoverMedium.RUNNER;
	readonly toType: typeof CustodyType.EMPLOYEE;
	readonly toEmployeeCode: string;
	readonly toLocationCode?: never;
}

export type DummyAcceptedHandoverFixture = DummyLogisticHandoverFixture | DummyRunnerPickupFixture;

// Deterministic accepted handovers that explain each seeded vehicle's current
// custody. Every entry produces one handover, movement, and status-history row.
export const DUMMY_ACCEPTED_HANDOVERS = [
	{
		vehicleCode: 'VEH-0002',
		medium: HandoverMedium.LOGISTIC_SERVICE,
		logisticServiceVehicleNumber: 'HR55LOG2202',
		fromLocationCode: 'PROC-GGN',
		toType: CustodyType.LOCATION,
		toLocationCode: 'WH-GGN',
		targetLocationCode: 'WH-GGN',
		initiatedByEmployeeCode: 'OM-001',
		respondedByEmployeeCode: 'WH-001',
		createdAt: '2026-11-02T09:00:00.000Z',
		respondedAt: '2026-11-02T14:30:00.000Z',
		fromStatus: 'PROCURED',
		toStatus: 'IN_INVENTORY',
	},
	{
		vehicleCode: 'VEH-0004',
		medium: HandoverMedium.RUNNER,
		fromLocationCode: 'PROC-GGN',
		toType: CustodyType.EMPLOYEE,
		toEmployeeCode: 'RN-001',
		targetLocationCode: 'WH-GGN',
		initiatedByEmployeeCode: 'OM-001',
		respondedByEmployeeCode: 'RN-001',
		createdAt: '2026-11-03T10:00:00.000Z',
		respondedAt: '2026-11-03T10:04:00.000Z',
		fromStatus: 'PROCURED',
		toStatus: 'IN_TRANSIT',
	},
	{
		vehicleCode: 'VEH-0005',
		medium: HandoverMedium.LOGISTIC_SERVICE,
		logisticServiceVehicleNumber: 'HR55LOG2205',
		fromLocationCode: 'YARD-GGN',
		toType: CustodyType.LOCATION,
		toLocationCode: 'WH-NCR',
		targetLocationCode: 'WH-NCR',
		initiatedByEmployeeCode: 'OM-002',
		respondedByEmployeeCode: 'WH-003',
		createdAt: '2026-11-04T08:15:00.000Z',
		respondedAt: '2026-11-04T16:45:00.000Z',
		fromStatus: 'PROCURED',
		toStatus: 'IN_INVENTORY',
	},
	{
		vehicleCode: 'VEH-0006',
		medium: HandoverMedium.LOGISTIC_SERVICE,
		logisticServiceVehicleNumber: 'HR55LOG2206',
		fromLocationCode: 'PROC-GGN',
		toType: CustodyType.LOCATION,
		toLocationCode: 'WS-GGN',
		targetLocationCode: 'WS-GGN',
		initiatedByEmployeeCode: 'OM-001',
		respondedByEmployeeCode: 'WS-001',
		createdAt: '2026-11-05T09:30:00.000Z',
		respondedAt: '2026-11-05T12:10:00.000Z',
		fromStatus: 'PROCURED',
		toStatus: 'UNDER_REPAIR',
	},
	{
		vehicleCode: 'VEH-0007',
		medium: HandoverMedium.LOGISTIC_SERVICE,
		logisticServiceVehicleNumber: 'HR55LOG2207',
		fromLocationCode: 'YARD-GGN',
		toType: CustodyType.LOCATION,
		toLocationCode: 'ST-GGN',
		targetLocationCode: 'ST-GGN',
		initiatedByEmployeeCode: 'OM-002',
		respondedByEmployeeCode: 'SR-001',
		createdAt: '2026-11-06T11:00:00.000Z',
		respondedAt: '2026-11-06T13:20:00.000Z',
		fromStatus: 'PROCURED',
		toStatus: 'IN_INVENTORY',
	},
	{
		vehicleCode: 'VEH-0008',
		medium: HandoverMedium.RUNNER,
		fromLocationCode: 'PROC-GGN',
		toType: CustodyType.EMPLOYEE,
		toEmployeeCode: 'RN-002',
		targetLocationCode: 'ST-GGN',
		initiatedByEmployeeCode: 'OM-001',
		respondedByEmployeeCode: 'RN-002',
		createdAt: '2026-11-07T10:00:00.000Z',
		respondedAt: '2026-11-07T10:06:00.000Z',
		fromStatus: 'PROCURED',
		toStatus: 'IN_TRANSIT',
	},
	{
		vehicleCode: 'VEH-0010',
		medium: HandoverMedium.LOGISTIC_SERVICE,
		logisticServiceVehicleNumber: 'HR55LOG2210',
		fromLocationCode: 'PROC-GGN',
		toType: CustodyType.LOCATION,
		toLocationCode: 'WS-GGN',
		targetLocationCode: 'WS-GGN',
		initiatedByEmployeeCode: 'OM-001',
		respondedByEmployeeCode: 'WS-001',
		createdAt: '2026-11-08T09:00:00.000Z',
		respondedAt: '2026-11-08T11:15:00.000Z',
		fromStatus: 'PROCURED',
		toStatus: 'UNDER_REPAIR',
	},
] as const satisfies readonly DummyAcceptedHandoverFixture[];
