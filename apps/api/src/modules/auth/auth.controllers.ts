import type { Static } from '@sinclair/typebox';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import { clearAuthCookies, getRefreshTokenFromRequest, setAuthCookies } from './auth.cookies.ts';
import type { loginBodySchema } from './auth.schemas.ts';
import { loginWithPassword, logoutSession, refreshSession } from './auth.service.ts';

type LoginBody = Static<typeof loginBodySchema>;

export async function loginController(
	request: FastifyRequest<{ Body: LoginBody }>,
	reply: FastifyReply,
): Promise<void> {
	const result = await loginWithPassword(request.server.database, request.body);
	setAuthCookies(reply, result);
	request.log.info({ employeeId: result.employee.id }, 'Login successful');
	reply.code(StatusCode.OK).send(result);
}

export async function refreshController(
	request: FastifyRequest,
	reply: FastifyReply,
): Promise<void> {
	const refreshToken = getRefreshTokenFromRequest(request);
	if (refreshToken === undefined) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Refresh token is required');
	}

	const result = await refreshSession(request.server.database, refreshToken);
	setAuthCookies(reply, result);
	request.log.info({ employeeId: result.employee.id }, 'Session refreshed');
	reply.code(StatusCode.OK).send(result);
}

export async function logoutController(
	request: FastifyRequest,
	reply: FastifyReply,
): Promise<void> {
	await logoutSession(request.server.database, getRefreshTokenFromRequest(request));
	clearAuthCookies(reply);
	reply.code(StatusCode.NO_CONTENT).send();
}
