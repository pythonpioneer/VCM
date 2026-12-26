import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	employeeCreateBodySchema,
	employeeListItemSchema,
	employeeListResponseSchema,
} from './employee.schemas.ts';

export const employeeListOptions: FastifySchema = {
	tags: ['Employees'],
	summary: 'List employees',
	description:
		'Returns all employee records without critical information. Password hashes and ' +
		'employee QR codes are excluded. Results are ordered by employee code.',
	response: {
		[StatusCode.OK]: {
			description: 'Employee records without critical credential or QR fields.',
			...employeeListResponseSchema,
		},
	},
};

export const employeeCreateOptions: FastifySchema = {
	tags: ['Employees'],
	summary: 'Create employee',
	description:
		'Creates a new employee. Requires the employee:create permission, which is ' +
		'restricted to ADMIN. Password hashes and employee QR codes are never returned.',
	body: employeeCreateBodySchema,
	response: {
		[StatusCode.CREATED]: {
			description: 'Created employee without critical credential or QR fields.',
			...employeeListItemSchema,
		},
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid employee data or location.',
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token.',
		},
		[StatusCode.FORBIDDEN]: {
			description: 'Insufficient permissions.',
		},
		[StatusCode.CONFLICT]: {
			description: 'Employee code or email already exists.',
		},
	},
};
