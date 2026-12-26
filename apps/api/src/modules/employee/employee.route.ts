import type { FastifyInstance } from 'fastify';
import { Permission } from '#/config/rbac/permissions.ts';
import {
	type CreateEmployeeBody,
	createEmployeeController,
	type ListEmployeesQuery,
	listEmployeesController,
} from './employee.controllers.ts';
import { employeeCreateOptions, employeeListOptions } from './employee.options.ts';

export default function employeeRoutes(app: FastifyInstance) {
	app.get<{ Querystring: ListEmployeesQuery }>(
		'/employees',
		{
			schema: employeeListOptions,
			preHandler: [app.authenticate, app.authorize([Permission.EMPLOYEE_READ_ANY])],
		},
		listEmployeesController,
	);

	app.post<{ Body: CreateEmployeeBody }>(
		'/employees',
		{
			schema: employeeCreateOptions,
			preHandler: [app.authenticate, app.authorize([Permission.EMPLOYEE_CREATE])],
		},
		createEmployeeController,
	);
}
