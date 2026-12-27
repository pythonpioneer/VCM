import { Value } from '@sinclair/typebox/value';
import { fields } from '@vcm/shared/validationSchema/fields';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import { verifyPassword } from '#/lib/auth/password.ts';
import { generateRefreshToken, hashRefreshToken } from '#/lib/auth/tokens.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import {
	type AuthEmployeeProfile,
	createRefreshTokenRecord,
	findEmployeeForLogin,
	findRefreshTokenByHash,
	revokeAllRefreshTokensForEmployee,
	revokeRefreshTokenByHash,
	rotateRefreshTokenRecord,
} from './auth.repo.ts';

export interface AuthTokens {
	accessToken: string;
	refreshToken: string;
	tokenType: 'Bearer';
	expiresIn: number;
}

export interface AuthResult extends AuthTokens {
	employee: AuthEmployeeProfile;
}

// Valid Argon2id hash used only to equalize verification cost for unknown or
// inactive accounts, preventing account enumeration via response timing.
const DUMMY_PASSWORD_HASH =
	// biome-ignore lint/security/noSecrets: fixed non-secret timing-equalization hash.
	'$argon2id$v=19$m=19456,t=2,p=1$tjQKfRIUoB4GfrXQLhpF0A$VNG9yADJWc3qBkx5pnmyc87wgz0KVGWlgRY8_afaCo4';

function toAuthEmployeeProfile(employee: AuthEmployeeProfile): AuthEmployeeProfile {
	return {
		id: employee.id,
		employeeCode: employee.employeeCode,
		name: employee.name,
		email: employee.email,
		phone: employee.phone,
		role: employee.role,
		locationId: employee.locationId,
	};
}

async function issueSession(
	database: DatabaseService,
	employee: AuthEmployeeProfile,
): Promise<AuthResult> {
	const accessToken = signAccessToken(
		{ sub: employee.id, role: employee.role, locationId: employee.locationId },
		{
			secret: env.JWT_ACCESS_SECRET,
			ttlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
		},
	);
	const refreshToken = generateRefreshToken();
	const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_SECONDS * 1000);

	await createRefreshTokenRecord(database, {
		employeeId: employee.id,
		tokenHash: hashRefreshToken(refreshToken),
		expiresAt,
	});

	return {
		accessToken: accessToken.token,
		refreshToken,
		tokenType: 'Bearer',
		expiresIn: accessToken.expiresIn,
		employee: toAuthEmployeeProfile(employee),
	};
}

export async function loginWithPassword(
	database: DatabaseService,
	input: { identifier: string; password: string },
): Promise<AuthResult> {
	const identifier = input.identifier.trim();
	if (identifier.length === 0) {
		throw new HttpError(400, 'Identifier is required');
	}

	const employee = await findEmployeeForLogin(database, identifier);

	if (employee === null || !employee.isActive) {
		await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
		throw new HttpError(401, 'Invalid credentials');
	}

	const passwordMatches = await verifyPassword(input.password, employee.passwordHash);
	if (!passwordMatches) {
		throw new HttpError(401, 'Invalid credentials');
	}

	return issueSession(database, employee);
}

export async function refreshSession(
	database: DatabaseService,
	rawRefreshToken: string,
): Promise<AuthResult> {
	const refreshToken = rawRefreshToken.trim();
	if (!Value.Check(fields.token, refreshToken)) {
		throw new HttpError(401, 'Invalid refresh token');
	}

	const storedToken = await findRefreshTokenByHash(database, hashRefreshToken(refreshToken));
	const now = new Date();
	if (storedToken === null) {
		throw new HttpError(401, 'Invalid refresh token');
	}

	if (storedToken.revokedAt !== null) {
		// A revoked token being replayed indicates possible theft; revoke the
		// whole family rather than allowing a stale token to continue.
		await revokeAllRefreshTokensForEmployee(database, storedToken.employeeId, now);
		throw new HttpError(401, 'Invalid refresh token');
	}

	if (storedToken.expiresAt.getTime() <= now.getTime() || !storedToken.employee.isActive) {
		await revokeRefreshTokenByHash(database, hashRefreshToken(refreshToken), now);
		throw new HttpError(401, 'Invalid refresh token');
	}

	const nextRefreshToken = generateRefreshToken();
	const nextExpiresAt = new Date(now.getTime() + env.REFRESH_TOKEN_TTL_SECONDS * 1000);
	const rotated = await rotateRefreshTokenRecord(database, {
		oldTokenId: storedToken.id,
		employeeId: storedToken.employeeId,
		newTokenHash: hashRefreshToken(nextRefreshToken),
		newExpiresAt: nextExpiresAt,
		revokedAt: now,
	});
	if (!rotated) {
		throw new HttpError(401, 'Invalid refresh token');
	}

	const accessToken = signAccessToken(
		{
			sub: storedToken.employee.id,
			role: storedToken.employee.role,
			locationId: storedToken.employee.locationId,
		},
		{
			secret: env.JWT_ACCESS_SECRET,
			ttlSeconds: env.ACCESS_TOKEN_TTL_SECONDS,
		},
	);

	return {
		accessToken: accessToken.token,
		refreshToken: nextRefreshToken,
		tokenType: 'Bearer',
		expiresIn: accessToken.expiresIn,
		employee: toAuthEmployeeProfile(storedToken.employee),
	};
}

export async function logoutSession(
	database: DatabaseService,
	rawRefreshToken: string | undefined,
): Promise<void> {
	if (rawRefreshToken === undefined) {
		return;
	}

	const refreshToken = rawRefreshToken.trim();
	if (refreshToken.length === 0) {
		return;
	}

	await revokeRefreshTokenByHash(database, hashRefreshToken(refreshToken), new Date());
}
