import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	vehicleCreateBodySchema,
	vehicleDetailSchema,
	vehicleListQuerySchema,
	vehicleListResponseSchema,
	vehicleParamsSchema,
	vehicleQrCodeResponseSchema,
} from './vehicle.schema.ts';

export const vehicleListOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'List vehicles',
	description:
		'Returns vehicle records and the total number of matching vehicles. Supports case-insensitive ' +
		'search (vehicle name/code/chassis/registration), location and added-by filters, added-date ' +
		'range, and sorting by created date or vehicle name. Results are scoped by role and cached in ' +
		'Redis for 15 minutes per normalized scope/filter combination.',
	querystring: vehicleListQuerySchema,
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle records and total count.',
			...vehicleListResponseSchema,
		},
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid query parameters.',
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token.',
		},
		[StatusCode.FORBIDDEN]: {
			description: 'Insufficient permissions.',
		},
	},
};

export const vehicleGetOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'Get vehicle details',
	description: 'Returns complete vehicle details for the given vehicle ID.',
	params: vehicleParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle details.',
			...vehicleDetailSchema,
		},
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid vehicle ID.',
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token.',
		},
		[StatusCode.FORBIDDEN]: {
			description: 'Insufficient permissions.',
		},
		[StatusCode.NOT_FOUND]: {
			description: 'Vehicle not found.',
		},
	},
};

export const vehicleQrCodeOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'Get vehicle QR payload',
	description:
		'Returns the QR payload for the given vehicle ID, which is the vehicle ID itself. Requires vehicle:qr:read permission.',
	params: vehicleParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle QR payload (the vehicle ID).',
			...vehicleQrCodeResponseSchema,
		},
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid vehicle ID.',
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token.',
		},
		[StatusCode.FORBIDDEN]: {
			description: 'Insufficient permissions.',
		},
		[StatusCode.NOT_FOUND]: {
			description: 'Vehicle not found.',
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
			...vehicleDetailSchema,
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
