import type { FastifySchema } from 'fastify';
import { StatusCode } from '#/constants/statusCode.ts';
import {
	loginBodySchema,
	loginResponseSchema,
	optionalRefreshTokenBodySchema,
	refreshTokenCookieSchema,
} from './auth.schemas.ts';

// `cookies` is read by @fastify/swagger for OpenAPI docs but is not part of
// Fastify's runtime schema type.
type AuthFastifySchema = FastifySchema & { cookies?: unknown };

const refreshTokenInputDescription =
	'Web clients use the HttpOnly vcm_refresh_token cookie, which browsers attach automatically. ' +
	'React Native clients send {"refreshToken": "<token>"} as the JSON body. If both are supplied, ' +
	'the JSON body takes precedence.';

export const loginOptions: FastifySchema = {
	tags: ['Auth'],
	summary: 'Login with employee credentials',
	description:
		'Authenticates using a password and an identifier that may be an email address, ' +
		'employee code, or mobile number. Returns access and refresh tokens both in the JSON ' +
		'response and as HttpOnly cookies.',
	body: loginBodySchema,
	response: {
		[StatusCode.OK]: {
			description: 'Authenticated session tokens.',
			...loginResponseSchema,
		},
	},
};

export const refreshOptions: AuthFastifySchema = {
	tags: ['Auth'],
	summary: 'Rotate session tokens',
	description:
		`Reads the refresh token from the cookie or the optional JSON body and rotates it. ${refreshTokenInputDescription} ` +
		'Returns a new access/refresh token pair in both JSON and HttpOnly cookies.',
	body: optionalRefreshTokenBodySchema,
	cookies: refreshTokenCookieSchema,
	response: {
		[StatusCode.OK]: {
			description: 'Rotated session tokens.',
			...loginResponseSchema,
		},
	},
};

export const logoutOptions: AuthFastifySchema = {
	tags: ['Auth'],
	summary: 'Logout',
	description: `Revokes the refresh token and clears auth cookies. ${refreshTokenInputDescription}`,
	body: optionalRefreshTokenBodySchema,
	cookies: refreshTokenCookieSchema,
	response: {
		[StatusCode.NO_CONTENT]: {
			description: 'Session revoked and cookies cleared.',
		},
		[StatusCode.UNAUTHORIZED]: {
			description: 'Missing or invalid access token.',
		},
	},
};
