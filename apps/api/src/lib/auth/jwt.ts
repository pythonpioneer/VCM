import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { env } from '#/config/env/env.ts';

export interface AccessTokenClaims {
	sub: string;
	role: string;
	locationId?: string | null;
}

export interface AccessTokenPayload extends AccessTokenClaims {
	locationId: string | null;
	iat: number;
	exp: number;
	iss: string;
	aud: string;
	type: 'access';
	jti: string;
}

export interface SignAccessTokenOptions {
	secret: string;
	ttlSeconds: number;
	now?: number;
}

export interface VerifyAccessTokenOptions {
	now?: number;
}

const TOKEN_ISSUER = 'vcm';
const TOKEN_AUDIENCE = 'vcm-api';
const TOKEN_TYPE = 'access';
const JWT_HEADER = {
	alg: 'HS256',
	typ: 'JWT',
} as const;
const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;

// JWT claims are base64url JSON, allowing the standard JWT shape without
// pulling in a third-party dependency for this single HMAC use case.
function encodeSegment(value: string): string {
	return Buffer.from(value, 'utf8').toString('base64url');
}

function decodeSegment(segment: string): string | undefined {
	if (!BASE64URL_PATTERN.test(segment)) {
		return undefined;
	}

	try {
		return Buffer.from(segment, 'base64url').toString('utf8');
	} catch {
		return undefined;
	}
}

function parseJsonSegment(value: string | undefined): unknown {
	if (value === undefined) {
		return undefined;
	}

	try {
		return JSON.parse(value);
	} catch {
		return undefined;
	}
}

function signInput(input: string, secret: string): Buffer {
	return createHmac('sha256', secret).update(input).digest();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidPayload(value: unknown): value is AccessTokenPayload {
	if (!isRecord(value)) {
		return false;
	}

	return (
		typeof value.sub === 'string' &&
		value.sub.length > 0 &&
		typeof value.role === 'string' &&
		value.role.length > 0 &&
		(value.locationId === null ||
			value.locationId === undefined ||
			(typeof value.locationId === 'string' && value.locationId.length > 0)) &&
		typeof value.iat === 'number' &&
		typeof value.exp === 'number' &&
		value.iss === TOKEN_ISSUER &&
		value.aud === TOKEN_AUDIENCE &&
		value.type === TOKEN_TYPE &&
		typeof value.jti === 'string' &&
		value.jti.length > 0
	);
}

export function signAccessToken(
	claims: AccessTokenClaims,
	options: SignAccessTokenOptions,
): { token: string; expiresIn: number } {
	const issuedAt = Math.floor((options.now ?? Date.now()) / 1000);
	const expiresAt = issuedAt + options.ttlSeconds;
	const payload: AccessTokenPayload = {
		sub: claims.sub,
		role: claims.role,
		locationId: claims.locationId ?? null,
		iat: issuedAt,
		exp: expiresAt,
		iss: TOKEN_ISSUER,
		aud: TOKEN_AUDIENCE,
		type: TOKEN_TYPE,
		jti: randomUUID(),
	};

	const encodedHeader = encodeSegment(JSON.stringify(JWT_HEADER));
	const encodedPayload = encodeSegment(JSON.stringify(payload));
	const signingInput = `${encodedHeader}.${encodedPayload}`;
	const encodedSignature = signInput(signingInput, options.secret).toString('base64url');

	return {
		token: `${signingInput}.${encodedSignature}`,
		expiresIn: options.ttlSeconds,
	};
}

export function verifyAccessToken(
	token: string,
	secret: string = env.JWT_ACCESS_SECRET,
	options?: VerifyAccessTokenOptions,
): AccessTokenPayload {
	const parts = token.split('.');
	if (parts.length !== 3) {
		throw new Error('Invalid access token');
	}

	const [encodedHeader, encodedPayload, encodedSignature] = parts;
	const header = parseJsonSegment(decodeSegment(encodedHeader));
	const payload = parseJsonSegment(decodeSegment(encodedPayload));

	if (
		!isRecord(header) ||
		header.alg !== JWT_HEADER.alg ||
		header.typ !== JWT_HEADER.typ ||
		!BASE64URL_PATTERN.test(encodedSignature) ||
		!isValidPayload(payload)
	) {
		throw new Error('Invalid access token');
	}

	const expectedSignature = signInput(`${encodedHeader}.${encodedPayload}`, secret);
	const actualSignature = Buffer.from(encodedSignature, 'base64url');
	if (
		actualSignature.length !== expectedSignature.length ||
		!timingSafeEqual(actualSignature, expectedSignature)
	) {
		throw new Error('Invalid access token');
	}

	const nowSeconds = Math.floor((options?.now ?? Date.now()) / 1000);
	if (payload.exp <= nowSeconds || payload.iat > nowSeconds) {
		throw new Error('Expired access token');
	}

	return { ...payload, locationId: payload.locationId ?? null };
}
