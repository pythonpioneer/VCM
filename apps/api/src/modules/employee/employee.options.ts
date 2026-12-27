import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	employeeCreateBodySchema,
	employeeListItemSchema,
	employeeListQuerySchema,
	employeeListResponseSchema,
} from './employee.schemas.ts';

export const employeeListOptions: FastifySchema = {
	tags: ['Employees'],
	summary: 'List employees',
	description:
		'Returns employee records without critical information and the total number of ' +
		'matching employees. Password hashes and employee QR codes are excluded. Supports ' +
		'case-insensitive name/email search and location code/name filters, combined with ' +
		'AND. Results are ordered by employee code and cached in Redis for 15 minutes per ' +
		'normalized filter combination.',
	querystring: employeeListQuerySchema,
	response: {
		[StatusCode.OK]: {
			description: 'Employee records without critical credential or QR fields.',
			...employeeListResponseSchema,
		},
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid query parameters.',
		},
	},
};

export const employeeMeOptions: FastifySchema = {
	tags: ['Employees'],
	summary: 'Get current employee',
	description:
		'Returns the authenticated employee record without critical information. Password ' +
		'hashes and employee QR codes are excluded. The response is cached in Redis for 6 ' +
		'hours per employee (TTL-only invalidation).',
	response: {
		[StatusCode.OK]: {
			description: 'Authenticated employee without critical credential or QR fields.',
			...employeeListItemSchema,
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token, or inactive employee account.',
		},
	},
};

export const employeeCreateOptions: FastifySchema = {
	tags: ['Employees'],
	summary: 'Create employee',
	description:
		'Creates a new employee. Requires the employee:create permission, which is ' +
		'restricted to ADMIN. Employee code must use the role prefix (ADM/OM/WH/RN/WS/SR/VW) followed by numbers only. ' +
		'Runners cannot have a location; operations manager location is optional; other roles ' +
		'require an active location matching the role. Password hashes and employee QR codes are never returned.',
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
			description: 'Employee code, email, or phone already exists.',
		},
	},
};
