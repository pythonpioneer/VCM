import type { FastifyInstance } from 'fastify';
import { listEmployeesController } from './employee.controllers.ts';
import { employeeListOptions } from './employee.options.ts';
import { Permission } from '#/config/rbac/permissions.ts';

export default function employeeRoutes(app: FastifyInstance) {
	app.get(
		'/employees',
		{
			schema: employeeListOptions,
			preHandler: [app.authenticate, app.authorize([Permission.EMPLOYEE_READ_ANY])],
		},
		listEmployeesController,
	);
}
