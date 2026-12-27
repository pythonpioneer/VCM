import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { locationListResponseSchema } from './location.schemas.ts';

export const locationListOptions: FastifySchema = {
	tags: ['Locations'],
	summary: 'List locations',
	description:
		'Returns all operational locations and the total number of locations, ordered by ' +
		'location code.',
	response: {
		[StatusCode.OK]: {
			description: 'Operational location records and total count.',
			...locationListResponseSchema,
		},
	},
};
