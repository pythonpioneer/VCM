import type { Static } from '@sinclair/typebox';
import type { EmployeeRole } from '@vcm/database/client';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { EmployeeRecord } from './employee.repo.ts';
import type { employeeCreateBodySchema, employeeListQuerySchema } from './employee.schemas.ts';
import { createEmployee, getCurrentEmployee, listEmployees } from './employee.service.ts';

export type CreateEmployeeBody = Static<typeof employeeCreateBodySchema>;
export type ListEmployeesQuery = Static<typeof employeeListQuerySchema>;

export interface EmployeeListItem {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string | null;
	locationName: string | null;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface EmployeeListResponse {
	employees: EmployeeListItem[];
	total: number;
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
		locationName: employee.locationName,
		isActive: employee.isActive,
		createdAt: employee.createdAt.toISOString(),
		updatedAt: employee.updatedAt.toISOString(),
	};
}

export async function listEmployeesController(
	request: FastifyRequest<{ Querystring: ListEmployeesQuery }>,
): Promise<EmployeeListResponse> {
	const result = await listEmployees(
		request.server.database,
		request.server.redis,
		request.log,
		request.query,
	);
	return {
		employees: result.employees.map(toEmployeeListItem),
		total: result.total,
	};
}

export async function createEmployeeController(
	request: FastifyRequest<{ Body: CreateEmployeeBody }>,
	reply: FastifyReply,
): Promise<void> {
	const employee = await createEmployee(
		request.server.database,
		request.server.redis,
		request.log,
		request.body,
	);
	reply.code(StatusCode.CREATED).send(toEmployeeListItem(employee));
}

export async function getCurrentEmployeeController(
	request: FastifyRequest,
): Promise<EmployeeListItem> {
	const employeeId = request.auth?.employeeId;
	if (employeeId === undefined) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	const employee = await getCurrentEmployee(
		request.server.database,
		request.server.redis,
		request.log,
		employeeId,
	);
	return toEmployeeListItem(employee);
}
