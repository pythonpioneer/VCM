import type { Static } from '@sinclair/typebox';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { loginBodySchema, loginResponseSchema } from './auth.schemas.ts';

type LoginBody = Static<typeof loginBodySchema>;

// Keep credentials out of logs while still recording the validated fields.
function getLoggableLoginInput(body: LoginBody): Record<string, unknown> {
	const { password, ...input } = body;
	return {
		...input,
		passwordProvided: password.length > 0,
	};
}

export default function authRoutes(app: FastifyInstance) {
	app.post(
		'/login',
		{
			schema: {
				body: loginBodySchema,
				response: {
					[StatusCode.OK]: loginResponseSchema,
				},
			},
		},
		async (request: FastifyRequest<{ Body: LoginBody }>) => {
			request.log.info(
				{ loginInput: getLoggableLoginInput(request.body) },
				'Login input received',
			);
			return { received: true };
		},
	);
}
