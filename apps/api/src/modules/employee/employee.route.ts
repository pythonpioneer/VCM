import type { FastifyInstance } from 'fastify';
import { authenticate } from '#/modules/auth/auth.guard.ts';
import { listEmployeesController } from './employee.controllers.ts';
import { employeeListOptions } from './employee.options.ts';

export default function employeeRoutes(app: FastifyInstance) {
	app.get(
		'/employees',
		{ schema: employeeListOptions, preHandler: authenticate },
		listEmployeesController,
	);
}
