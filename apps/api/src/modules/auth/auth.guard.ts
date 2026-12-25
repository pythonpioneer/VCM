import type { FastifyInstance, FastifyRequest } from 'fastify';
import { env } from '#/config/env/env.ts';
import { StatusCode } from '#/constants/statusCode.ts';
import { verifyAccessToken } from '#/lib/auth/jwt.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import { getAccessTokenFromRequest } from './auth.cookies.ts';

export interface AuthenticatedPrincipal {
	employeeId: string;
	role: string;
}

declare module 'fastify' {
	interface FastifyRequest {
		auth: AuthenticatedPrincipal | undefined;
	}
}

// Fastify requires decorated request properties to be declared once during
// plugin registration so every request starts with a predictable value.
export function decorateAuthRequest(app: FastifyInstance): void {
	app.decorateRequest('auth', undefined);
}

// Verifies the access token and attaches its claims to the request. This guard
// is intentionally role-agnostic: authenticated employees of any role pass,
// while route-specific permissions can inspect request.auth afterwards.
export async function authenticate(request: FastifyRequest): Promise<void> {
	const token = getAccessTokenFromRequest(request);
	if (token === undefined) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	let principal: AuthenticatedPrincipal;
	try {
		const payload = verifyAccessToken(token, env.JWT_ACCESS_SECRET);
		principal = { employeeId: payload.sub, role: payload.role };
	} catch {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Invalid or expired access token');
	}

	request.auth = principal;
}
