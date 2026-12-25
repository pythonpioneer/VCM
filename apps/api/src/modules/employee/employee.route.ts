import type { FastifyInstance, FastifyRequest } from 'fastify';
import { employeeListOptions } from './employee.options.ts';
import { type EmployeeListItem, listEmployees } from './employee.service.ts';

async function listEmployeesHandler(request: FastifyRequest): Promise<EmployeeListItem[]> {
	return listEmployees(request.server.database);
}

export default function employeeRoutes(app: FastifyInstance) {
	app.get('/employees', { schema: employeeListOptions }, listEmployeesHandler);
}
