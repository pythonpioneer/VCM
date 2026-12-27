import { describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { verifyAccessToken } from '#/lib/auth/jwt.ts';
import { hashRefreshToken } from '#/lib/auth/tokens.ts';
import {
	createFakeDatabaseService,
	type RefreshTokenCreateArgs,
	type RefreshTokenFindUniqueArgs,
	type RefreshTokenUpdateManyArgs,
} from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';
import {
	createStoredRefreshToken,
	employeeRow,
	getSetCookies,
	OLD_REFRESH_TOKEN,
} from './auth.fixtures.ts';

const { default: buildApp } = await import('#/app.ts');

const REFRESH_URL = '/auth/refresh';

describe('refresh route', () => {
	it('rotates a refresh token from the cookie without requiring a body', async () => {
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
			refreshTokenCreate,
			refreshTokenFindUnique,
			refreshTokenUpdateMany,
		});
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: REFRESH_URL,
				headers: {
					cookie: `theme=dark; vcm_refresh_token=${OLD_REFRESH_TOKEN}`,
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
			refreshTokenCreate,
			refreshTokenFindUnique,
			refreshTokenUpdateMany,
		});
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: REFRESH_URL,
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
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: REFRESH_URL,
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
			const app = await buildApp({ database, redis: createFakeRedisService() });

			try {
				const request =
					scenario === 'missing'
						? { method: 'POST' as const, url: REFRESH_URL }
						: {
								method: 'POST' as const,
								url: REFRESH_URL,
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
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: REFRESH_URL,
				headers: { cookie: `vcm_refresh_token=${OLD_REFRESH_TOKEN}` },
			});

			expect(response.statusCode).toBe(401);
			expect(refreshTokenCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});
});
