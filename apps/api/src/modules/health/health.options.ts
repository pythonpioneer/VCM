import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { liveHealthSchema, readyHealthSchema } from './health.schemas.ts';

export const liveHealthOptions: FastifySchema = {
	tags: ['Health'],
	summary: 'Liveness probe',
	description:
		'Indicates whether the API process is running and able to respond to HTTP requests. ' +
		'Does not check downstream dependencies. Intended for container/orchestrator liveness checks.',
	response: {
		[StatusCode.OK]: {
			description: 'Process is alive.',
			...liveHealthSchema,
		},
	},
};

// Separate health, readiness, and startup options when their contracts/checks diverge.
export const healthOptions: FastifySchema = {
	tags: ['Health'],
	summary: 'Readiness probe',
	description:
		'Indicates whether the API is ready to receive traffic. ' +
		'Should include required dependency checks and return 503 when the service cannot safely serve requests.',
	response: {
		[StatusCode.OK]: {
			description: 'Service is ready to receive traffic.',
			...readyHealthSchema,
		},
		[StatusCode.SERVICE_UNAVAILABLE]: {
			description: 'Service is not ready to receive traffic.',
			...readyHealthSchema,
		},
	},
};
