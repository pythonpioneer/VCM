import { EmployeeRole } from '@vcm/database/client';
import pino from 'pino';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env.ts';
import { verifyAccessToken } from '#/lib/auth/jwt.ts';
import { hashPassword } from '#/lib/auth/password.ts';
import { hashRefreshToken } from '#/lib/auth/tokens.ts';
import {
	createFakeDatabaseService,
	type EmployeeFindFirst,
	type RefreshTokenCreateArgs,
	type RefreshTokenFindUniqueArgs,
	type RefreshTokenUpdateManyArgs,
} from '../../../__tests__/helpers/database.ts';

const { default: buildApp } = await import('#/app.ts');

// biome-ignore lint/security/noSecrets: fictional phone number for auth tests.
const TEST_PHONE = '+919876543210';
const TEST_PASSWORD = 'correct-horse-battery-staple';
const OLD_REFRESH_TOKEN = 'a'.repeat(64);

const employeeRow = {
	id: '11111111-1111-4111-8111-111111111111',
	employeeCode: 'ADM-001',
	name: 'Rajesh Menon',
	email: 'admin@vcm.test',
	phone: TEST_PHONE,
	role: EmployeeRole.ADMIN,
	// biome-ignore lint/nursery/noNull: global-role employees have no assigned location.
	locationId: null,
	passwordHash: '',
	isActive: true,
};

let passwordHash = '';

beforeAll(async () => {
	passwordHash = await hashPassword(TEST_PASSWORD);
});

function createStoredRefreshToken(overrides?: { revokedAt?: Date | null; expiresAt?: Date }) {
	return {
		id: '22222222-2222-4222-8222-222222222222',
		employeeId: employeeRow.id,
		expiresAt: overrides?.expiresAt ?? new Date(Date.now() + 60_000),
		revokedAt: overrides?.revokedAt ?? null,
		employee: {
			id: employeeRow.id,
			employeeCode: employeeRow.employeeCode,
			name: employeeRow.name,
			email: employeeRow.email,
			phone: employeeRow.phone,
			role: employeeRow.role,
			locationId: employeeRow.locationId,
			isActive: true,
		},
	};
}

function getSetCookies(headers: Record<string, unknown>): string[] {
	const header = headers['set-cookie'];
	if (header === undefined) {
		return [];
	}
	return Array.isArray(header) ? header.map(String) : [String(header)];
}

describe('auth routes', () => {
	it('logs in with email and returns tokens in JSON and cookies', async () => {
		const logLines: string[] = [];
		const logger = pino(
			{ level: 'info' },
			{
				write(chunk: string) {
					logLines.push(chunk);
				},
			},
		);
		const employeeFindFirst = vi.fn<EmployeeFindFirst>(async () => ({
			...employeeRow,
			passwordHash,
		}));
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			employeeFindFirst,
			refreshTokenCreate,
		});
		const app = await buildApp({ loggerInstance: logger, database });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/login',
				payload: {
					identifier: '  ADMIN@VCM.TEST  ',
					password: TEST_PASSWORD,
				},
			});

			expect(response.statusCode).toBe(200);
			const body = response.json<{
				accessToken: string;
				refreshToken: string;
				tokenType: string;
				expiresIn: number;
				employee: Record<string, unknown>;
			}>();
			expect(body.tokenType).toBe('Bearer');
			expect(body.expiresIn).toBe(env.ACCESS_TOKEN_TTL_SECONDS);
			expect(body.refreshToken).toHaveLength(64);
			expect(body.employee).toEqual({
				id: employeeRow.id,
				employeeCode: employeeRow.employeeCode,
				name: employeeRow.name,
				email: employeeRow.email,
				phone: employeeRow.phone,
				role: employeeRow.role,
				locationId: employeeRow.locationId,
			});
			expect(body.employee).not.toHaveProperty('passwordHash');

			const claims = verifyAccessToken(body.accessToken, env.JWT_ACCESS_SECRET);
			expect(claims.sub).toBe(employeeRow.id);
			expect(claims.role).toBe(EmployeeRole.ADMIN);

			const query = employeeFindFirst.mock.calls[0]?.[0];
			const orClauses = query?.where?.OR ?? [];
			expect(orClauses).toContainEqual({
				email: { equals: 'ADMIN@VCM.TEST', mode: 'insensitive' },
			});

			expect(refreshTokenCreate).toHaveBeenCalledTimes(1);
			const created = refreshTokenCreate.mock.calls[0]?.[0];
			expect(created?.data.employeeId).toBe(employeeRow.id);
			expect(created?.data.tokenHash).toBe(hashRefreshToken(body.refreshToken));
			expect(created?.data.tokenHash).not.toBe(body.refreshToken);
			expect(created?.data.expiresAt.getTime()).toBeGreaterThan(Date.now());

			const cookies = getSetCookies(response.headers);
			expect(cookies).toHaveLength(2);
			expect(cookies.some((cookie) => cookie.startsWith('vcm_access_token='))).toBe(true);
			expect(cookies.some((cookie) => cookie.startsWith('vcm_refresh_token='))).toBe(true);
			for (const cookie of cookies) {
				expect(cookie).toContain('HttpOnly');
				expect(cookie).toContain('SameSite=Lax');
			}

			expect(logLines.join('')).not.toContain(TEST_PASSWORD);
			expect(logLines.join('')).not.toContain('admin@vcm.test');
		} finally {
			await app.close();
		}
	});

	it('matches phone numbers and employee codes as the login identifier', async () => {
		const employeeFindFirst = vi.fn<EmployeeFindFirst>(async () => ({
			...employeeRow,
			passwordHash,
		}));
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			employeeFindFirst,
			refreshTokenCreate,
		});
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/login',
				payload: {
					identifier: `  ${TEST_PHONE}  `,
					password: TEST_PASSWORD,
				},
			});

			expect(response.statusCode).toBe(200);
			const query = employeeFindFirst.mock.calls[0]?.[0];
			expect(query?.where?.OR).toContainEqual({
				phone: { equals: TEST_PHONE },
			});
			expect(query?.where?.OR).toContainEqual({
				employeeCode: { equals: TEST_PHONE, mode: 'insensitive' },
			});
		} finally {
			await app.close();
		}
	});

	it('rejects wrong passwords, unknown accounts, and inactive accounts with 401', async () => {
		for (const scenario of ['wrong-password', 'unknown', 'inactive'] as const) {
			const employeeFindFirst = vi.fn<EmployeeFindFirst>(async () => {
				if (scenario === 'unknown') {
					// biome-ignore lint/nursery/noNull: repository returns null when no employee matches.
					return null;
				}
				return {
					...employeeRow,
					passwordHash,
					isActive: scenario !== 'inactive',
				};
			});
			const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
				async () => ({ id: 'token-id' }),
			);
			const database = createFakeDatabaseService({
				employeeFindFirst,
				refreshTokenCreate,
			});
			const app = await buildApp({ database });

			try {
				const response = await app.inject({
					method: 'POST',
					url: '/login',
					payload: {
						identifier: employeeRow.email,
						password:
							scenario === 'wrong-password' ? 'wrong-password-123' : TEST_PASSWORD,
					},
				});

				expect(response.statusCode).toBe(401);
				expect(response.json<{ message: string }>().message).toBe('Invalid credentials');
				expect(refreshTokenCreate).not.toHaveBeenCalled();
				expect(getSetCookies(response.headers)).toHaveLength(0);
			} finally {
				await app.close();
			}
		}
	});

	it('rejects invalid login fields with 400', async () => {
		const app = await buildApp({ database: createFakeDatabaseService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/login',
				payload: {
					identifier: 'admin@vcm.test',
					password: 'short',
				},
			});

			expect(response.statusCode).toBe(400);
		} finally {
			await app.close();
		}
	});

	it('rotates a refresh token from the cookie without requiring a body', async () => {
		const employeeFindFirst = vi.fn<EmployeeFindFirst>(async () => ({
			...employeeRow,
			passwordHash,
		}));
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const refreshTokenFindUnique = vi.fn<
			(args: RefreshTokenFindUniqueArgs) => Promise<unknown>
		>(async () => createStoredRefreshToken());
		const refreshTokenUpdateMany = vi.fn<
			(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
		>(async () => ({ count: 1 }));
		const database = createFakeDatabaseService({
			employeeFindFirst,
			refreshTokenCreate,
			refreshTokenFindUnique,
			refreshTokenUpdateMany,
		});
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/refresh',
				headers: {
					cookie: `vcm_refresh_token=${OLD_REFRESH_TOKEN}`,
				},
			});

			expect(response.statusCode).toBe(200);
			const body = response.json<{
				accessToken: string;
				refreshToken: string;
			}>();
			expect(body.refreshToken).not.toBe(OLD_REFRESH_TOKEN);
			expect(body.refreshToken).toHaveLength(64);
			expect(verifyAccessToken(body.accessToken, env.JWT_ACCESS_SECRET).sub).toBe(
				employeeRow.id,
			);

			expect(refreshTokenFindUnique).toHaveBeenCalledWith({
				where: { tokenHash: hashRefreshToken(OLD_REFRESH_TOKEN) },
				select: expect.any(Object),
			});
			expect(refreshTokenUpdateMany).toHaveBeenCalledWith({
				where: { id: expect.any(String), revokedAt: null },
				data: { revokedAt: expect.any(Date) },
			});
			expect(refreshTokenCreate).toHaveBeenCalledWith({
				data: expect.objectContaining({
					employeeId: employeeRow.id,
					tokenHash: hashRefreshToken(body.refreshToken),
				}),
			});
			expect(getSetCookies(response.headers)).toHaveLength(2);
		} finally {
			await app.close();
		}
	});

	it('accepts a refresh token from the JSON body', async () => {
		const employeeFindFirst = vi.fn<EmployeeFindFirst>(async () => ({
			...employeeRow,
			passwordHash,
		}));
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const refreshTokenFindUnique = vi.fn<
			(args: RefreshTokenFindUniqueArgs) => Promise<unknown>
		>(async () => createStoredRefreshToken());
		const refreshTokenUpdateMany = vi.fn<
			(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
		>(async () => ({ count: 1 }));
		const database = createFakeDatabaseService({
			employeeFindFirst,
			refreshTokenCreate,
			refreshTokenFindUnique,
			refreshTokenUpdateMany,
		});
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/refresh',
				payload: { refreshToken: OLD_REFRESH_TOKEN },
			});

			expect(response.statusCode).toBe(200);
			expect(refreshTokenFindUnique).toHaveBeenCalledWith({
				where: { tokenHash: hashRefreshToken(OLD_REFRESH_TOKEN) },
				select: expect.any(Object),
			});
		} finally {
			await app.close();
		}
	});

	it('revokes the token family when a revoked refresh token is reused', async () => {
		const refreshTokenFindUnique = vi.fn<
			(args: RefreshTokenFindUniqueArgs) => Promise<unknown>
		>(async () => createStoredRefreshToken({ revokedAt: new Date() }));
		const refreshTokenUpdateMany = vi.fn<
			(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
		>(async () => ({ count: 1 }));
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			refreshTokenFindUnique,
			refreshTokenUpdateMany,
			refreshTokenCreate,
		});
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/refresh',
				headers: { cookie: `vcm_refresh_token=${OLD_REFRESH_TOKEN}` },
			});

			expect(response.statusCode).toBe(401);
			expect(refreshTokenUpdateMany).toHaveBeenCalledWith({
				where: { employeeId: employeeRow.id, revokedAt: null },
				data: { revokedAt: expect.any(Date) },
			});
			expect(refreshTokenCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects expired, unknown, invalid, and missing refresh tokens', async () => {
		const scenarios = ['expired', 'unknown', 'invalid', 'missing'] as const;
		for (const scenario of scenarios) {
			const refreshTokenFindUnique = vi.fn<
				(args: RefreshTokenFindUniqueArgs) => Promise<unknown>
			>(async () => {
				if (scenario === 'unknown') {
					// biome-ignore lint/nursery/noNull: repository returns null for unknown hashes.
					return null;
				}
				return createStoredRefreshToken({
					expiresAt:
						scenario === 'expired'
							? new Date(Date.now() - 1_000)
							: new Date(Date.now() + 60_000),
				});
			});
			const refreshTokenUpdateMany = vi.fn<
				(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
			>(async () => ({ count: 1 }));
			const database = createFakeDatabaseService({
				refreshTokenFindUnique,
				refreshTokenUpdateMany,
			});
			const app = await buildApp({ database });

			try {
				const request =
					scenario === 'missing'
						? { method: 'POST' as const, url: '/refresh' }
						: {
								method: 'POST' as const,
								url: '/refresh',
								headers: {
									cookie: `vcm_refresh_token=${
										scenario === 'invalid' ? 'too-short' : OLD_REFRESH_TOKEN
									}`,
								},
							};
				const response = await app.inject(request);

				expect(response.statusCode).toBe(401);
				if (scenario === 'expired') {
					expect(refreshTokenUpdateMany).toHaveBeenCalledWith({
						where: {
							tokenHash: hashRefreshToken(OLD_REFRESH_TOKEN),
							revokedAt: null,
						},
						data: { revokedAt: expect.any(Date) },
					});
				}
				if (scenario === 'invalid' || scenario === 'missing') {
					expect(refreshTokenFindUnique).not.toHaveBeenCalled();
				}
			} finally {
				await app.close();
			}
		}
	});

	it('rejects refresh when the rotation update loses the race', async () => {
		const refreshTokenFindUnique = vi.fn<
			(args: RefreshTokenFindUniqueArgs) => Promise<unknown>
		>(async () => createStoredRefreshToken());
		const refreshTokenUpdateMany = vi.fn<
			(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
		>(async () => ({ count: 0 }));
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			refreshTokenFindUnique,
			refreshTokenUpdateMany,
			refreshTokenCreate,
		});
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/refresh',
				headers: { cookie: `vcm_refresh_token=${OLD_REFRESH_TOKEN}` },
			});

			expect(response.statusCode).toBe(401);
			expect(refreshTokenCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('revokes the refresh token and clears cookies on logout', async () => {
		const refreshTokenUpdateMany = vi.fn<
			(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
		>(async () => ({ count: 1 }));
		const database = createFakeDatabaseService({ refreshTokenUpdateMany });
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/logout',
				headers: { cookie: `vcm_refresh_token=${OLD_REFRESH_TOKEN}` },
			});

			expect(response.statusCode).toBe(204);
			expect(refreshTokenUpdateMany).toHaveBeenCalledWith({
				where: { tokenHash: hashRefreshToken(OLD_REFRESH_TOKEN), revokedAt: null },
				data: { revokedAt: expect.any(Date) },
			});
			const cookies = getSetCookies(response.headers);
			expect(cookies).toHaveLength(2);
			for (const cookie of cookies) {
				expect(cookie).toContain('Max-Age=0');
			}
		} finally {
			await app.close();
		}
	});

	it('clears cookies on logout even when no token is supplied', async () => {
		const refreshTokenUpdateMany = vi.fn<
			(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
		>(async () => ({ count: 1 }));
		const database = createFakeDatabaseService({ refreshTokenUpdateMany });
		const app = await buildApp({ database });

		try {
			const response = await app.inject({ method: 'POST', url: '/logout' });

			expect(response.statusCode).toBe(204);
			expect(refreshTokenUpdateMany).not.toHaveBeenCalled();
			expect(getSetCookies(response.headers)).toHaveLength(2);
		} finally {
			await app.close();
		}
	});

	it('returns not found for the removed register route', async () => {
		const app = await buildApp({ database: createFakeDatabaseService() });

		try {
			const response = await app.inject({ method: 'POST', url: '/register' });

			expect(response.statusCode).toBe(404);
		} finally {
			await app.close();
		}
	});
});
