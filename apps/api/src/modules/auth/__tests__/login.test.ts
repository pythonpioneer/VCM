import pino from 'pino';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { verifyAccessToken } from '#/lib/auth/jwt.ts';
import { hashPassword } from '#/lib/auth/password.ts';
import { hashRefreshToken } from '#/lib/auth/tokens.ts';
import {
	createFakeDatabaseService,
	type EmployeeFindFirst,
	type RefreshTokenCreateArgs,
} from '../../../__tests__/helpers/database.ts';
import { employeeRow, getSetCookies, TEST_PASSWORD, TEST_PHONE } from './auth.fixtures.ts';

const { default: buildApp } = await import('#/app.ts');

const LOGIN_URL = '/auth/login';

let passwordHash = '';

beforeAll(async () => {
	passwordHash = await hashPassword(TEST_PASSWORD);
});

describe('login route', () => {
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
				url: LOGIN_URL,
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
			expect(claims.role).toBe(employeeRow.role);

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
			const accessCookie = cookies.find((cookie) => cookie.startsWith('vcm_access_token='));
			const refreshCookie = cookies.find((cookie) => cookie.startsWith('vcm_refresh_token='));
			expect(accessCookie).toContain(`Max-Age=${env.ACCESS_TOKEN_TTL_SECONDS}`);
			expect(refreshCookie).toContain(`Max-Age=${env.REFRESH_TOKEN_TTL_SECONDS}`);
			for (const cookie of cookies) {
				expect(cookie).toContain('Path=/');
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
				url: LOGIN_URL,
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
					url: LOGIN_URL,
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
				url: LOGIN_URL,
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
});

describe('removed auth routes', () => {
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
