import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { qrCodeResponseSchema, qrParamsSchema, vehicleQrParamsSchema } from './qr.schema.ts';

const errorResponses = {
	[StatusCode.BAD_REQUEST]: {
		description: 'Invalid entity ID.',
	},
	[StatusCode.UNAUTHORIZED]: {
		description: 'Missing or invalid access token.',
	},
	[StatusCode.FORBIDDEN]: {
		description: 'Insufficient permissions.',
	},
	[StatusCode.NOT_FOUND]: {
		description: 'Entity not found.',
	},
};

export const vehicleQrCodeOptions: FastifySchema = {
	tags: ['QR Codes'],
	summary: 'Get vehicle QR payload',
	description:
		'Returns the vehicle QR payload (vehicle UUID) by looking up the vehicle registration number. Requires qr:read permission (ADMIN/OPERATIONS_MANAGER).',
	params: vehicleQrParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Vehicle QR payload (the vehicle ID).',
			...qrCodeResponseSchema,
		},
		...errorResponses,
	},
};

export const employeeQrCodeOptions: FastifySchema = {
	tags: ['QR Codes'],
	summary: 'Get employee QR payload',
	description:
		'Returns the employee QR payload, which is the employee UUID. Requires qr:read permission (ADMIN/OPERATIONS_MANAGER).',
	params: qrParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Employee QR payload (the employee ID).',
			...qrCodeResponseSchema,
		},
		...errorResponses,
	},
};

export const locationQrCodeOptions: FastifySchema = {
	tags: ['QR Codes'],
	summary: 'Get location QR payload',
	description:
		'Returns the location QR payload, which is the location UUID. Requires qr:read permission (ADMIN/OPERATIONS_MANAGER).',
	params: qrParamsSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Location QR payload (the location ID).',
			...qrCodeResponseSchema,
		},
		...errorResponses,
	},
};
