import type { EmployeeRole } from '@vcm/database/client';

import type { DummyLocationCode } from './dummy-locations.fixtures.ts';

export interface DummyEmployeeFixture {
	readonly employeeCode: string;
	readonly name: string;
	readonly email: string;
	readonly role: EmployeeRole;
	readonly locationCode?: DummyLocationCode;
}

// Global roles and mobile runners have no home location; operational staff
// are distributed one per site so each location has a handler to scan QR codes.
export const DUMMY_EMPLOYEES: readonly DummyEmployeeFixture[] = [
	{
		employeeCode: 'ADM-001',
		name: 'Rajesh Menon',
		email: 'admin@vcm.test',
		role: 'ADMIN',
	},
	{
		employeeCode: 'OM-001',
		name: 'Priya Deshmukh',
		email: 'ops.manager1@vcm.test',
		role: 'OPERATIONS_MANAGER',
	},
	{
		employeeCode: 'OM-002',
		name: 'Vikram Nair',
		email: 'ops.manager2@vcm.test',
		role: 'OPERATIONS_MANAGER',
	},
	{
		employeeCode: 'WH-001',
		name: 'Amit Sharma',
		email: 'warehouse1@vcm.test',
		role: 'WAREHOUSE_EMPLOYEE',
		locationCode: 'WH-GGN',
	},
	{
		employeeCode: 'WH-002',
		name: 'Sunil Verma',
		email: 'warehouse2@vcm.test',
		role: 'WAREHOUSE_EMPLOYEE',
		locationCode: 'WH-NCR',
	},
	{
		employeeCode: 'WS-001',
		name: 'Rakesh Patel',
		email: 'workshop1@vcm.test',
		role: 'WORKSHOP_EMPLOYEE',
		locationCode: 'WS-GGN',
	},
	{
		employeeCode: 'WS-002',
		name: 'Deepak Joshi',
		email: 'workshop2@vcm.test',
		role: 'WORKSHOP_EMPLOYEE',
		locationCode: 'WS-GGN',
	},
	{
		employeeCode: 'SH-001',
		name: 'Neha Kulkarni',
		email: 'showroom1@vcm.test',
		role: 'SHOWROOM_EMPLOYEE',
		locationCode: 'ST-GGN',
	},
	{
		employeeCode: 'SH-002',
		name: 'Kavita Reddy',
		email: 'showroom2@vcm.test',
		role: 'SHOWROOM_EMPLOYEE',
		locationCode: 'ST-NCR',
	},
	{
		employeeCode: 'RN-001',
		name: 'Arjun Singh',
		email: 'runner1@vcm.test',
		role: 'RUNNER',
	},
	{
		employeeCode: 'RN-002',
		name: 'Rohit Das',
		email: 'runner2@vcm.test',
		role: 'RUNNER',
	},
	{
		employeeCode: 'RN-003',
		name: 'Suresh Yadav',
		email: 'runner3@vcm.test',
		role: 'RUNNER',
	},
	{
		employeeCode: 'RN-004',
		name: 'Imran Shaikh',
		email: 'runner4@vcm.test',
		role: 'RUNNER',
	},
];
