import type { EmployeeRole } from '@vcm/database/client';

import type { DummyLocationCode } from './dummy-locations.fixtures.ts';

export interface DummyEmployeeFixture {
	readonly employeeCode: string;
	readonly name: string;
	readonly email: string;
	readonly role: EmployeeRole;
	readonly locationCode?: DummyLocationCode;
}

// 1 admin + 4 employees per role, scattered across operational locations.
// Runners have no home location; operations managers may have a location.
export const DUMMY_EMPLOYEES: readonly DummyEmployeeFixture[] = [
	{
		employeeCode: 'ADM-001',
		name: 'Rajesh Menon',
		email: 'admin@vcm.test',
		role: 'ADMIN',
		locationCode: 'PROC-GGN',
	},
	{
		employeeCode: 'OM-001',
		name: 'Priya Deshmukh',
		email: 'ops.manager1@vcm.test',
		role: 'OPERATIONS_MANAGER',
		locationCode: 'PROC-GGN',
	},
	{
		employeeCode: 'OM-002',
		name: 'Vikram Nair',
		email: 'ops.manager2@vcm.test',
		role: 'OPERATIONS_MANAGER',
		locationCode: 'YARD-GGN',
	},
	{
		employeeCode: 'OM-003',
		name: 'Anita Kapoor',
		email: 'ops.manager3@vcm.test',
		role: 'OPERATIONS_MANAGER',
		locationCode: 'WH-GGN',
	},
	{
		employeeCode: 'OM-004',
		name: 'Sanjay Rao',
		email: 'ops.manager4@vcm.test',
		role: 'OPERATIONS_MANAGER',
		locationCode: 'ST-NCR',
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
		locationCode: 'WH-GGN',
	},
	{
		employeeCode: 'WH-003',
		name: 'Manoj Tiwari',
		email: 'warehouse3@vcm.test',
		role: 'WAREHOUSE_EMPLOYEE',
		locationCode: 'WH-NCR',
	},
	{
		employeeCode: 'WH-004',
		name: 'Harish Gupta',
		email: 'warehouse4@vcm.test',
		role: 'WAREHOUSE_EMPLOYEE',
		locationCode: 'WH-NCR',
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
		employeeCode: 'WS-003',
		name: 'Nitin Chauhan',
		email: 'workshop3@vcm.test',
		role: 'WORKSHOP_EMPLOYEE',
		locationCode: 'WS-GGN',
	},
	{
		employeeCode: 'WS-004',
		name: 'Pankaj Mishra',
		email: 'workshop4@vcm.test',
		role: 'WORKSHOP_EMPLOYEE',
		locationCode: 'WS-GGN',
	},
	{
		employeeCode: 'SR-001',
		name: 'Neha Kulkarni',
		email: 'showroom1@vcm.test',
		role: 'SHOWROOM_EMPLOYEE',
		locationCode: 'ST-GGN',
	},
	{
		employeeCode: 'SR-002',
		name: 'Kavita Reddy',
		email: 'showroom2@vcm.test',
		role: 'SHOWROOM_EMPLOYEE',
		locationCode: 'ST-GGN',
	},
	{
		employeeCode: 'SR-003',
		name: 'Pooja Iyer',
		email: 'showroom3@vcm.test',
		role: 'SHOWROOM_EMPLOYEE',
		locationCode: 'ST-NCR',
	},
	{
		employeeCode: 'SR-004',
		name: 'Meera Nambiar',
		email: 'showroom4@vcm.test',
		role: 'SHOWROOM_EMPLOYEE',
		locationCode: 'ST-NCR',
	},
	{
		employeeCode: 'VW-001',
		name: 'Tarun Bhatia',
		email: 'viewer1@vcm.test',
		role: 'VIEWER',
		locationCode: 'PROC-GGN',
	},
	{
		employeeCode: 'VW-002',
		name: 'Isha Malhotra',
		email: 'viewer2@vcm.test',
		role: 'VIEWER',
		locationCode: 'YARD-GGN',
	},
	{
		employeeCode: 'VW-003',
		name: 'Gaurav Sethi',
		email: 'viewer3@vcm.test',
		role: 'VIEWER',
		locationCode: 'WS-GGN',
	},
	{
		employeeCode: 'VW-004',
		name: 'Ritu Arora',
		email: 'viewer4@vcm.test',
		role: 'VIEWER',
		locationCode: 'ST-NCR',
	},
];
