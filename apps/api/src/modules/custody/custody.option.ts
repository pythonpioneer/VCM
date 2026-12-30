import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	acceptHandoverBodySchema,
	createHandoverBodySchema,
	dropoffHandoverBodySchema,
	handoverResponseSchema,
	pendingHandoverListResponseSchema,
} from './custody.schema.ts';

export const createHandoverOptions: FastifySchema = {
	tags: ['Custody'],
	summary: 'Initiate a location handover via runner or logistic service',
	description:
		'Location staff scan the vehicle QR (vehicleId) or enter its alphanumeric RC number ' +
		'(registrationNumber) and pick the destination plus a transport medium. ' +
		'Runner medium (default, and selected when runnerId is present) creates a pending ' +
		'handover expiring in 10 minutes; vehicle custody changes when the runner scans the ' +
		'vehicle QR. Logistic service medium records the external vehicle number, immediately ' +
		'marks the vehicle IN_TRANSIT, and never expires until destination acceptance.',
	body: createHandoverBodySchema,
	response: {
		[StatusCode.CREATED]: handoverResponseSchema,
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid vehicle, runner, logistic service, or destination data.',
		},
		[StatusCode.UNAUTHORIZED]: { description: 'Missing or invalid access token.' },
		[StatusCode.FORBIDDEN]: { description: 'Insufficient permissions or wrong location.' },
		[StatusCode.NOT_FOUND]: { description: 'Vehicle not found.' },
		[StatusCode.CONFLICT]: {
			description: 'Sold vehicle, pending handover, or runner custody conflict.',
		},
	},
};

export const dropoffHandoverOptions: FastifySchema = {
	tags: ['Custody'],
	summary: 'Initiate a runner to location handover',
	description:
		'The runner scans the destination location QR. The scanned location must match the ' +
		'destination assigned during dispatch. Creates a pending handover expiring in 10 minutes.',
	body: dropoffHandoverBodySchema,
	response: {
		[StatusCode.CREATED]: handoverResponseSchema,
		[StatusCode.BAD_REQUEST]: {
			description: 'Invalid location or location does not match assigned destination.',
		},
		[StatusCode.UNAUTHORIZED]: { description: 'Missing or invalid access token.' },
		[StatusCode.FORBIDDEN]: { description: 'Only a runner holding a vehicle may drop off.' },
		[StatusCode.CONFLICT]: {
			description: 'No vehicle in custody, missing destination, or pending handover.',
		},
	},
};

export const pendingHandoverListOptions: FastifySchema = {
	tags: ['Custody'],
	summary: 'List pending handovers visible to the caller',
	description:
		'Returns live pending handovers enriched with vehicle, location, and employee summaries. ' +
		'Runners see only pickups assigned to them, location employees see only arrivals targeting ' +
		'their assigned location, and ADMIN/OPERATIONS_MANAGER see all live pending handovers. ' +
		'Expired runner requests are excluded while non-expiring logistics requests remain visible.',
	response: {
		[StatusCode.OK]: {
			description: 'Role-scoped live pending handovers and total count.',
			...pendingHandoverListResponseSchema,
		},
		[StatusCode.UNAUTHORIZED]: { description: 'Missing or invalid access token.' },
		[StatusCode.FORBIDDEN]: {
			description: 'Insufficient permissions or no assigned location.',
		},
	},
};

export const acceptHandoverOptions: FastifySchema = {
	tags: ['Custody'],
	summary: 'Accept a pending handover by scanning the vehicle QR',
	description:
		'The assigned runner scans the QR and accepts pickup; location staff or admin/OM accept runner ' +
		'or logistic service arrival at the target location. Custody, vehicle status, movement history, ' +
		'and status history update atomically. Expired runner handovers return 410; logistic service ' +
		'handovers do not expire.',
	body: acceptHandoverBodySchema,
	response: {
		[StatusCode.OK]: handoverResponseSchema,
		[StatusCode.BAD_REQUEST]: { description: 'Invalid vehicle ID.' },
		[StatusCode.UNAUTHORIZED]: { description: 'Missing or invalid access token.' },
		[StatusCode.FORBIDDEN]: { description: 'Caller is not the intended recipient.' },
		[StatusCode.NOT_FOUND]: { description: 'Vehicle not found.' },
		[StatusCode.CONFLICT]: {
			description: 'No pending handover, concurrent change, or custody conflict.',
		},
		[StatusCode.GONE]: { description: 'Handover expired; initiate again.' },
	},
};
