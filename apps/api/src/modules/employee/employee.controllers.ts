import type { Static } from '@sinclair/typebox';
import type { EmployeeRole } from '@vcm/database/client';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { type EmployeeRecord, findAllEmployees } from './employee.repo.ts';
import type { employeeCreateBodySchema } from './employee.schemas.ts';
import { createEmployee } from './employee.service.ts';

export type CreateEmployeeBody = Static<typeof employeeCreateBodySchema>;

export interface EmployeeListItem {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string | null;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

// Explicitly map the public response so future sensitive Employee columns
// cannot leak through the list endpoint.
function toEmployeeListItem(employee: EmployeeRecord): EmployeeListItem {
	return {
		id: employee.id,
		employeeCode: employee.employeeCode,
		name: employee.name,
		email: employee.email,
		phone: employee.phone,
		role: employee.role,
		locationId: employee.locationId,
		isActive: employee.isActive,
		createdAt: employee.createdAt.toISOString(),
		updatedAt: employee.updatedAt.toISOString(),
	};
}

export async function listEmployeesController(
	request: FastifyRequest,
): Promise<EmployeeListItem[]> {
	const employees = await findAllEmployees(request.server.database);
	return employees.map(toEmployeeListItem);
}

export async function createEmployeeController(
	request: FastifyRequest<{ Body: CreateEmployeeBody }>,
	reply: FastifyReply,
): Promise<void> {
	const employee = await createEmployee(request.server.database, request.body);
	reply.code(StatusCode.CREATED).send(toEmployeeListItem(employee));
}
