import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	acceptHandoverBodySchema,
	createHandoverBodySchema,
	dropoffHandoverBodySchema,
	handoverResponseSchema,
} from './custody.schema.ts';

export const createHandoverOptions: FastifySchema = {
	tags: ['Custody'],
	summary: 'Initiate a location to runner handover',
	description:
		'Location staff scan the vehicle and runner QR IDs and pick the destination location. ' +
		'Creates a pending handover that expires after 10 minutes; vehicle custody changes only ' +
		'when the runner scans the vehicle QR via the accept endpoint.',
	body: createHandoverBodySchema,
	response: {
		[StatusCode.CREATED]: handoverResponseSchema,
		[StatusCode.BAD_REQUEST]: { description: 'Invalid vehicle, runner, or destination data.' },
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

export const acceptHandoverOptions: FastifySchema = {
	tags: ['Custody'],
	summary: 'Accept a pending handover by scanning the vehicle QR',
	description:
		'The assigned runner scans the qr and accepts pickup; location staff or admin/OM accept arrival at the ' +
		'target location. Custody, vehicle status, movement history, and status history update ' +
		'atomically. Expired handovers return 410 and must be re-initiated.',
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
