import { describe, expect, it } from 'vitest';
import { signAccessToken, verifyAccessToken } from '../jwt.ts';

const SECRET = 'test-signing-secret-with-at-least-32-characters';
const NOW = 1_800_000_000_000;

describe('access tokens', () => {
	it('signs and verifies a token with the expected claims', () => {
		const signed = signAccessToken(
			{
				sub: 'employee-id',
				role: 'ADMIN',
				locationId: '11111111-1111-4111-8111-111111111111',
			},
			{ secret: SECRET, ttlSeconds: 900, now: NOW },
		);

		expect(signed.expiresIn).toBe(900);
		expect(signed.token.split('.')).toHaveLength(3);

		const payload = verifyAccessToken(signed.token, SECRET, {
			now: NOW + 1_000,
		});
		expect(payload).toMatchObject({
			sub: 'employee-id',
			role: 'ADMIN',
			locationId: '11111111-1111-4111-8111-111111111111',
			type: 'access',
			iss: 'vcm',
			aud: 'vcm-api',
		});
		expect(payload.exp - payload.iat).toBe(900);
	});

	it('rejects tokens signed with another secret', () => {
		const signed = signAccessToken(
			{ sub: 'employee-id', role: 'ADMIN' },
			{ secret: SECRET, ttlSeconds: 900, now: NOW },
		);

		expect(() =>
			verifyAccessToken(signed.token, 'different-secret-with-at-least-32-chars', {
				now: NOW,
			}),
		).toThrow('Invalid access token');
	});

	it('rejects tampered payloads', () => {
		const signed = signAccessToken(
			{ sub: 'employee-id', role: 'ADMIN' },
			{ secret: SECRET, ttlSeconds: 900, now: NOW },
		);
		const [header, , signature] = signed.token.split('.');
		const tamperedPayload = Buffer.from(
			JSON.stringify({ sub: 'other-employee', role: 'ADMIN' }),
		).toString('base64url');

		expect(() =>
			verifyAccessToken(`${header}.${tamperedPayload}.${signature}`, SECRET, { now: NOW }),
		).toThrow('Invalid access token');
	});

	it('rejects expired and malformed tokens', () => {
		const signed = signAccessToken(
			{ sub: 'employee-id', role: 'ADMIN' },
			{ secret: SECRET, ttlSeconds: 60, now: NOW },
		);

		expect(() => verifyAccessToken(signed.token, SECRET, { now: NOW + 60_000 })).toThrow(
			'Expired access token',
		);
		expect(() => verifyAccessToken('not-a-token', SECRET)).toThrow('Invalid access token');
	});
});
