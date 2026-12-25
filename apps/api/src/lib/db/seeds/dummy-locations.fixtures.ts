import { LocationType } from '@vcm/database/client';

export interface DummyLocationFixture {
	readonly code: string;
	readonly name: string;
	readonly type: LocationType;
}

// Dummy operational locations, kept fictional and deterministic for local
// seeding. CUSTOMER locations are created by operations, not seeded.
export const DUMMY_LOCATIONS = [
	{
		code: 'PROC-GGN',
		name: 'Procurement Point - Gurgaon',
		type: LocationType.PROCUREMENT_POINT,
	},
	{
		code: 'YARD-GGN',
		name: 'Yard - Gurgaon',
		type: LocationType.YARD,
	},
	{
		code: 'WH-GGN',
		name: 'Warehouse - Gurgaon',
		type: LocationType.WAREHOUSE,
	},
	{
		code: 'WH-NCR',
		name: 'Warehouse - NCR',
		type: LocationType.WAREHOUSE,
	},
	{
		code: 'WS-GGN',
		name: 'Workshop - Gurgaon',
		type: LocationType.WORKSHOP,
	},
	{
		code: 'ST-GGN',
		name: 'Store - Gurgaon',
		type: LocationType.STORE,
	},
	{
		code: 'ST-NCR',
		name: 'Store - NCR',
		type: LocationType.STORE,
	},
] as const satisfies readonly DummyLocationFixture[];

export type DummyLocationCode = (typeof DUMMY_LOCATIONS)[number]['code'];
