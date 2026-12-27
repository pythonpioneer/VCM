import { describe, expect, it, vi } from 'vitest';
import { hashRefreshToken } from '#/lib/auth/tokens.ts';
import {
	createFakeDatabaseService,
	type RefreshTokenUpdateManyArgs,
} from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';
import { getSetCookies, OLD_REFRESH_TOKEN } from './auth.fixtures.ts';

const { default: buildApp } = await import('#/app.ts');

const LOGOUT_URL = '/auth/logout';

describe('logout route', () => {
	it('revokes the refresh token and clears cookies on logout', async () => {
		const refreshTokenUpdateMany = vi.fn<
			(args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>
		>(async () => ({ count: 1 }));
		const database = createFakeDatabaseService({ refreshTokenUpdateMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: LOGOUT_URL,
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
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({ method: 'POST', url: LOGOUT_URL });

			expect(response.statusCode).toBe(204);
			expect(refreshTokenUpdateMany).not.toHaveBeenCalled();
			expect(getSetCookies(response.headers)).toHaveLength(2);
		} finally {
			await app.close();
		}
	});
});
