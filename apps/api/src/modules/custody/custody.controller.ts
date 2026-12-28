import type { Static } from '@sinclair/typebox';
import type { FastifyReply, FastifyRequest } from 'fastify';

import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { createHandoverBodySchema } from './custody.schema.ts';
import { createHandoverService } from './custody.service.ts';

export type CreateHandoverBody = Static<typeof createHandoverBodySchema>;

export async function createHandoverController(
	request: FastifyRequest<{
		Body: CreateHandoverBody;
	}>,
	reply: FastifyReply,
) {
	const auth = request.auth;
	if (!auth) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	const handover = await createHandoverService(request.server.database, auth, request.body);

	return reply.code(StatusCode.CREATED).send({
		success: true,
		data: handover,
	});
}
