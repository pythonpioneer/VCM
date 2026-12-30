import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '#/config/env/env.ts';
import type { AuthTokens } from './auth.service.ts';

export const ACCESS_TOKEN_COOKIE = 'vcm_access_token';
export const REFRESH_TOKEN_COOKIE = 'vcm_refresh_token';

const BEARER_TOKEN_PATTERN = /^Bearer\s+(\S+)$/i;

// The Secure flag is explicit per-environment configuration (see .env files)
// rather than derived from NODE_ENV; the schema defaults it to true.
function isSecureCookie(): boolean {
	return env.COOKIE_SECURE;
}

function baseCookieOptions() {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: isSecureCookie(),
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function setAuthCookies(reply: FastifyReply, tokens: AuthTokens): void {
	reply.setCookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
		...baseCookieOptions(),
		maxAge: tokens.expiresIn,
	});
	reply.setCookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
		...baseCookieOptions(),
		maxAge: env.REFRESH_TOKEN_TTL_SECONDS,
	});
}

export function clearAuthCookies(reply: FastifyReply): void {
	const options = { ...baseCookieOptions(), maxAge: 0 };
	reply.clearCookie(ACCESS_TOKEN_COOKIE, options);
	reply.clearCookie(REFRESH_TOKEN_COOKIE, options);
}

export function getRefreshTokenFromRequest(request: FastifyRequest): string | undefined {
	const body = request.body;
	if (isRecord(body) && typeof body.refreshToken === 'string') {
		const token = body.refreshToken.trim();
		if (token.length > 0) {
			return token;
		}
	}

	const token = request.cookies[REFRESH_TOKEN_COOKIE];
	return token === undefined || token.trim().length === 0 ? undefined : token.trim();
}

// Reads the stateless access token from the standard native/API bearer header
// first, then falls back to the HttpOnly cookie used by browser clients. When
// an Authorization header is present it is treated as authoritative so a
// malformed header cannot silently downgrade to cookie authentication.
export function getAccessTokenFromRequest(request: FastifyRequest): string | undefined {
	const authorization = request.headers.authorization;
	if (authorization !== undefined) {
		const match = BEARER_TOKEN_PATTERN.exec(authorization.trim());
		return match?.[1];
	}

	const token = request.cookies[ACCESS_TOKEN_COOKIE];
	return token === undefined || token.trim().length === 0 ? undefined : token.trim();
}
