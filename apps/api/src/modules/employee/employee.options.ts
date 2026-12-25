import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { employeeListResponseSchema } from './employee.schemas.ts';

export const employeeListOptions: FastifySchema = {
	tags: ['Employees'],
	summary: 'List employees',
	description:
		'Requires any authenticated employee. Returns all employee records without critical ' +
		'information. Password hashes and employee QR codes are excluded. Results are ordered ' +
		'by employee code.',
	response: {
		[StatusCode.OK]: {
			description: 'Employee records without critical authentication or QR fields.',
			...employeeListResponseSchema,
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing, invalid, or expired access token.',
		},
	},
};
