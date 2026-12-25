import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '#/config/env.ts';
import type { AuthTokens } from './auth.service.ts';

export const ACCESS_TOKEN_COOKIE = 'vcm_access_token';
export const REFRESH_TOKEN_COOKIE = 'vcm_refresh_token';

function isSecureCookie(): boolean {
	return env.NODE_ENV === 'production' || env.NODE_ENV === 'stage';
}

function serializeCookie(
	name: string,
	value: string,
	maxAgeSeconds: number,
	expires?: string,
): string {
	const parts = [
		`${name}=${encodeURIComponent(value)}`,
		'Path=/',
		'HttpOnly',
		'SameSite=Lax',
		`Max-Age=${maxAgeSeconds}`,
	];
	if (expires !== undefined) {
		parts.push(`Expires=${expires}`);
	}
	if (isSecureCookie()) {
		parts.push('Secure');
	}
	return parts.join('; ');
}

function parseCookies(header: string | undefined): Map<string, string> {
	const cookies = new Map<string, string>();
	if (header === undefined) {
		return cookies;
	}

	for (const pair of header.split(';')) {
		const separatorIndex = pair.indexOf('=');
		if (separatorIndex <= 0) {
			continue;
		}
		const name = pair.slice(0, separatorIndex).trim();
		const rawValue = pair.slice(separatorIndex + 1).trim();
		try {
			cookies.set(name, decodeURIComponent(rawValue));
		} catch {
			cookies.set(name, rawValue);
		}
	}

	return cookies;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function setAuthCookies(reply: FastifyReply, tokens: AuthTokens): void {
	reply.header('Set-Cookie', [
		serializeCookie(ACCESS_TOKEN_COOKIE, tokens.accessToken, tokens.expiresIn),
		serializeCookie(REFRESH_TOKEN_COOKIE, tokens.refreshToken, env.REFRESH_TOKEN_TTL_SECONDS),
	]);
}

export function clearAuthCookies(reply: FastifyReply): void {
	const expiredAt = 'Thu, 01 Jan 1970 00:00:00 GMT';
	reply.header('Set-Cookie', [
		serializeCookie(ACCESS_TOKEN_COOKIE, '', 0, expiredAt),
		serializeCookie(REFRESH_TOKEN_COOKIE, '', 0, expiredAt),
	]);
}

export function getRefreshTokenFromRequest(request: FastifyRequest): string | undefined {
	const body = request.body;
	if (isRecord(body) && typeof body.refreshToken === 'string') {
		const token = body.refreshToken.trim();
		if (token.length > 0) {
			return token;
		}
	}

	const cookies = parseCookies(request.headers.cookie);
	const token = cookies.get(REFRESH_TOKEN_COOKIE);
	return token === undefined || token.trim().length === 0 ? undefined : token.trim();
}
