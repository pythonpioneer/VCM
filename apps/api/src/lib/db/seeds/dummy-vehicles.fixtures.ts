import { VehicleStatus } from '@vcm/database/client';

import type { DummyLocationCode } from './dummy-locations.fixtures.ts';

export interface DummyVehicleFixture {
	readonly vehicleCode: string;
	readonly chassisNumber: string;
	readonly engineNumber: string;
	readonly registrationNumber: string;
	readonly brand: string;
	readonly model: string;
	readonly variant?: string;
	readonly color: string;
	readonly status: VehicleStatus;
	readonly procurementLocationCode: DummyLocationCode;
	readonly registeredByEmployeeCode: string;
	readonly currentLocationCode?: DummyLocationCode;
	readonly currentCustodianEmployeeCode?: string;
}

// Deterministic dummy commuter bikes for local seeding. Registration/chassis/engine
// numbers are fictional and must not match real vehicles.
export const DUMMY_VEHICLES = [
	{
		vehicleCode: 'VEH-0001',
		chassisNumber: 'DUM-HSP-2024-0001',
		engineNumber: 'DUM-HSP-ENG-0001',
		registrationNumber: 'HR26-DUM-1001',
		brand: 'Hero',
		model: 'Splendor Plus',
		variant: 'Self Start',
		color: 'Black Silver',
		status: VehicleStatus.PROCURED,
		procurementLocationCode: 'PROC-GGN',
		registeredByEmployeeCode: 'ADM-001',
		currentLocationCode: 'PROC-GGN',
		currentCustodianEmployeeCode: 'OM-001',
	},
	{
		vehicleCode: 'VEH-0002',
		chassisNumber: 'DUM-HHF-2024-0002',
		engineNumber: 'DUM-HHF-ENG-0002',
		registrationNumber: 'HR26-DUM-1002',
		brand: 'Hero',
		model: 'HF Deluxe',
		variant: 'i3S',
		color: 'Candy Blazing Red',
		status: VehicleStatus.IN_INVENTORY,
		procurementLocationCode: 'PROC-GGN',
		registeredByEmployeeCode: 'OM-001',
		currentLocationCode: 'WH-GGN',
		currentCustodianEmployeeCode: 'WH-001',
	},
	{
		vehicleCode: 'VEH-0003',
		chassisNumber: 'DUM-HSH-2024-0003',
		engineNumber: 'DUM-HSH-ENG-0003',
		registrationNumber: 'HR26-DUM-1003',
		brand: 'Honda',
		model: 'Shine 125',
		variant: 'Drum',
		color: 'Black',
		status: VehicleStatus.PROCURED,
		procurementLocationCode: 'YARD-GGN',
		registeredByEmployeeCode: 'OM-002',
		currentLocationCode: 'YARD-GGN',
		currentCustodianEmployeeCode: 'OM-002',
	},
	{
		vehicleCode: 'VEH-0004',
		chassisNumber: 'DUM-HSP-2024-0004',
		engineNumber: 'DUM-HSP-ENG-0004',
		registrationNumber: 'HR26-DUM-1004',
		brand: 'Honda',
		model: 'SP 125',
		variant: 'Disc',
		color: 'Matte Axis Grey',
		status: VehicleStatus.IN_TRANSIT,
		procurementLocationCode: 'PROC-GGN',
		registeredByEmployeeCode: 'ADM-001',
		currentLocationCode: 'WH-NCR',
		currentCustodianEmployeeCode: 'RN-001',
	},
	{
		vehicleCode: 'VEH-0005',
		chassisNumber: 'DUM-BPL-2024-0005',
		engineNumber: 'DUM-BPL-ENG-0005',
		registrationNumber: 'HR26-DUM-1005',
		brand: 'Bajaj',
		model: 'Platina 100',
		variant: 'Kick Start',
		color: 'Ebony Black',
		status: VehicleStatus.IN_INVENTORY,
		procurementLocationCode: 'YARD-GGN',
		registeredByEmployeeCode: 'OM-003',
		currentLocationCode: 'WH-NCR',
		currentCustodianEmployeeCode: 'WH-003',
	},
	{
		vehicleCode: 'VEH-0006',
		chassisNumber: 'DUM-BCT-2024-0006',
		engineNumber: 'DUM-BCT-ENG-0006',
		registrationNumber: 'HR26-DUM-1006',
		brand: 'Bajaj',
		model: 'CT 110X',
		variant: 'ES',
		color: 'Matte Wild Green',
		status: VehicleStatus.UNDER_REPAIR,
		procurementLocationCode: 'PROC-GGN',
		registeredByEmployeeCode: 'OM-004',
		currentLocationCode: 'WS-GGN',
		currentCustodianEmployeeCode: 'WS-001',
	},
	{
		vehicleCode: 'VEH-0007',
		chassisNumber: 'DUM-TRD-2024-0007',
		engineNumber: 'DUM-TRD-ENG-0007',
		registrationNumber: 'HR26-DUM-1007',
		brand: 'TVS',
		model: 'Raider 125',
		variant: 'Disc',
		color: 'Striking Red',
		status: VehicleStatus.IN_INVENTORY,
		procurementLocationCode: 'YARD-GGN',
		registeredByEmployeeCode: 'ADM-001',
		currentLocationCode: 'ST-GGN',
		currentCustodianEmployeeCode: 'SR-001',
	},
	{
		vehicleCode: 'VEH-0008',
		chassisNumber: 'DUM-TST-2024-0008',
		engineNumber: 'DUM-TST-ENG-0008',
		registrationNumber: 'HR26-DUM-1008',
		brand: 'TVS',
		model: 'Star City Plus',
		variant: 'Disc',
		color: 'Grey Black',
		status: VehicleStatus.IN_TRANSIT,
		procurementLocationCode: 'PROC-GGN',
		registeredByEmployeeCode: 'OM-001',
		currentLocationCode: 'ST-NCR',
		currentCustodianEmployeeCode: 'RN-002',
	},
	{
		vehicleCode: 'VEH-0009',
		chassisNumber: 'DUM-HPS-2024-0009',
		engineNumber: 'DUM-HPS-ENG-0009',
		registrationNumber: 'HR26-DUM-1009',
		brand: 'Hero',
		model: 'Passion Plus',
		variant: 'Standard',
		color: 'Sports Red',
		status: VehicleStatus.SOLD,
		procurementLocationCode: 'YARD-GGN',
		registeredByEmployeeCode: 'OM-002',
		currentLocationCode: 'ST-NCR',
		currentCustodianEmployeeCode: 'SR-003',
	},
	{
		vehicleCode: 'VEH-0010',
		chassisNumber: 'DUM-BPL-2024-0010',
		engineNumber: 'DUM-BPL-ENG-0010',
		registrationNumber: 'HR26-DUM-1010',
		brand: 'Bajaj',
		model: 'Pulsar 125',
		variant: 'Neon Single Seat',
		color: 'Blue',
		status: VehicleStatus.UNDER_REPAIR,
		procurementLocationCode: 'PROC-GGN',
		registeredByEmployeeCode: 'ADM-001',
		currentLocationCode: 'WS-GGN',
		currentCustodianEmployeeCode: 'WS-004',
	},
] as const satisfies readonly DummyVehicleFixture[];
