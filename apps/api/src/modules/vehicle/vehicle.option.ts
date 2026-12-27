import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	vehicleCreateBodySchema,
	vehicleDetailSchema,
	vehicleListResponseSchema,
	vehicleParamsSchema,
	vehicleQrCodeResponseSchema,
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

export const vehicleGetOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'Get vehicle details',
	description:
		'Returns complete vehicle details for the given vehicle ID. Requires vehicle:read:any permission.',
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
	summary: 'Get vehicle QR code',
	description:
		'Returns only the QR code for the given vehicle ID. Requires vehicle:read:any permission.',
	params: vehicleParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle QR code.',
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
