import { Type } from '@sinclair/typebox';
import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { createHandoverBodySchema } from './custody.schema.ts';

export const createHandoverOptions: FastifySchema = {
	tags: ['Custody'],
	summary: 'Initiate a vehicle custody handover',
	description:
		'Creates a pending handover request. Source custody is derived from the vehicle; ' +
		'vehicle custody and status remain unchanged until the recipient accepts the handover.',
	body: createHandoverBodySchema,
	response: {
		[StatusCode.CREATED]: Type.Object({
			success: Type.Literal(true),
			data: Type.Object({
				id: Type.String({ format: 'uuid' }),
				vehicleId: Type.String({ format: 'uuid' }),
				status: Type.Literal('PENDING'),
			}),
		}),
	},
};
