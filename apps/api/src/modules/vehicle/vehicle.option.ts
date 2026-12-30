import { Type } from '@sinclair/typebox';
import { fields } from '@vcm/shared/validationSchema/fields';
import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	vehicleCreateBodySchema,
	vehicleDetailSchema,
	vehicleHistoryParamsSchema,
	vehicleHistoryResponseSchema,
	vehicleListQuerySchema,
	vehicleListResponseSchema,
	vehicleParamsSchema,
	vehicleQrCodeResponseSchema,
	vehicleRegistrationHistoryParamsSchema,
} from './vehicle.schema.ts';

export const vehicleListOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'List vehicles',
	description:
		'Returns vehicle records and the total number of matching vehicles. Supports case-insensitive ' +
		'search (vehicle name/code/chassis/registration), location and added-by filters, added-date ' +
		'range, and sorting by created date or vehicle name. Results are scoped by role and cached in ' +
		'Redis for 1 minute per normalized scope/filter combination.',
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

export const vehicleQrCodeOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'Get vehicle QR payload',
	description:
		'Returns the vehicle QR payload (vehicle UUID) by looking up the vehicle registration number. Requires qr:read permission (ADMIN/OPERATIONS_MANAGER). Kept for compatibility; prefer /qr/vehicles/:registrationNumber.',
	params: Type.Object({ registrationNumber: fields.registrationNumber }),
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle QR payload (the vehicle ID).',
			...vehicleQrCodeResponseSchema,
		},
		[StatusCode.BAD_REQUEST]: { description: 'Invalid registration number.' },
		[StatusCode.UNAUTHORIZED]: { description: 'Missing or invalid access token.' },
		[StatusCode.FORBIDDEN]: { description: 'Insufficient permissions.' },
		[StatusCode.NOT_FOUND]: { description: 'Vehicle not found.' },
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

export const vehicleHistoryOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'Get vehicle custody trail',
	description:
		'Returns full custody trail for a vehicle by vehicle ID, including immutable movements, ' +
		'status history, and handover attempts (pending/accepted/rejected/cancelled/expired) ordered newest-first.',
	params: vehicleHistoryParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle custody trail.',
			...vehicleHistoryResponseSchema,
		},
		[StatusCode.BAD_REQUEST]: { description: 'Invalid vehicle ID.' },
		[StatusCode.UNAUTHORIZED]: { description: 'Missing or invalid access token.' },
		[StatusCode.FORBIDDEN]: { description: 'Insufficient permissions.' },
		[StatusCode.NOT_FOUND]: { description: 'Vehicle not found.' },
	},
};

export const vehicleRegistrationHistoryOptions: FastifySchema = {
	tags: ['Vehicles'],
	summary: 'Get vehicle custody trail by registration number',
	description:
		'Returns full custody trail for a vehicle by registration number (case-insensitive), including ' +
		'movements, status history, and all handover attempts ordered newest-first.',
	params: vehicleRegistrationHistoryParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle custody trail.',
			...vehicleHistoryResponseSchema,
		},
		[StatusCode.BAD_REQUEST]: { description: 'Invalid registration number.' },
		[StatusCode.UNAUTHORIZED]: { description: 'Missing or invalid access token.' },
		[StatusCode.FORBIDDEN]: { description: 'Insufficient permissions.' },
		[StatusCode.NOT_FOUND]: { description: 'Vehicle not found.' },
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
