import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	vehicleCreateBodySchema,
	vehicleListItemSchema,
	vehicleListResponseSchema,
} from './vehicle.schema.ts';

export const vehicleListOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'List vehicles',
	description:
		'Returns vehicle records and the total number of vehicles. Requires vehicle:read:any permission.',
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle records and total count.',
			...vehicleListResponseSchema,
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token.',
		},
		[StatusCode.FORBIDDEN]: {
			description: 'Insufficient permissions.',
		},
	},
};

export const vehicleCreateOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'Create vehicle',
	description:
		'Creates a new vehicle record. Requires vehicle:create permission. The authenticated employee is recorded as the registrar.',
	body: vehicleCreateBodySchema,
	response: {
		[StatusCode.CREATED]: {
			description: 'Created vehicle record.',
			...vehicleListItemSchema,
		},
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid vehicle data or procurement location.',
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token.',
		},
		[StatusCode.FORBIDDEN]: {
			description: 'Insufficient permissions.',
		},
		[StatusCode.CONFLICT]: {
			description: 'Vehicle identifier already exists.',
		},
	},
};
