import pino from 'pino';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { verifyAccessToken } from '#/lib/auth/jwt.ts';
import { hashPassword } from '#/lib/auth/password.ts';
import { hashRefreshToken } from '#/lib/auth/tokens.ts';
import {
	createFakeDatabaseService,
	type EmployeeFindMany,
	type RefreshTokenCreateArgs,
} from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';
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
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [
			{
				...employeeRow,
				passwordHash,
			},
		]);
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			employeeFindMany,
			refreshTokenCreate,
		});
		const app = await buildApp({
			loggerInstance: logger,
			database,
			redis: createFakeRedisService(),
		});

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

			const query = employeeFindMany.mock.calls[0]?.[0];
			const orClauses = query?.where?.OR ?? [];
			expect(orClauses).toContainEqual({
				email: { equals: 'ADMIN@VCM.TEST', mode: 'insensitive' },
			});
			expect(query?.orderBy).toEqual([{ createdAt: 'asc' }, { id: 'asc' }]);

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
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [
			{
				...employeeRow,
				passwordHash,
			},
		]);
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			employeeFindMany,
			refreshTokenCreate,
		});
		const app = await buildApp({ database, redis: createFakeRedisService() });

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
			const query = employeeFindMany.mock.calls[0]?.[0];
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

	it('prefers the email match when an identifier matches multiple employees', async () => {
		const emailOwner = {
			...employeeRow,
			id: '33333333-3333-4333-8333-333333333333',
			employeeCode: 'OM-010',
			email: 'shared.identifier@vcm.test',
		};
		const phoneOwner = {
			...employeeRow,
			id: '44444444-4444-4444-8444-444444444444',
			employeeCode: 'WH-010',
			email: 'warehouse10@vcm.test',
			phone: emailOwner.email,
		};
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [
			// Return the phone match first so selection proves precedence rather than row order.
			{ ...phoneOwner, passwordHash },
			{ ...emailOwner, passwordHash },
		]);
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			employeeFindMany,
			refreshTokenCreate,
		});
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: LOGIN_URL,
				payload: {
					identifier: '  SHARED.IDENTIFIER@VCM.TEST  ',
					password: TEST_PASSWORD,
				},
			});

			expect(response.statusCode).toBe(200);
			expect(response.json<{ employee: { id: string } }>().employee.id).toBe(emailOwner.id);
		} finally {
			await app.close();
		}
	});

	it('rejects the matched email even when another active employee matches by phone', async () => {
		const inactiveEmailOwner = {
			...employeeRow,
			id: '55555555-5555-4555-8555-555555555555',
			employeeCode: 'OM-011',
			email: 'disabled.identifier@vcm.test',
			isActive: false,
		};
		const activePhoneOwner = {
			...employeeRow,
			id: '66666666-6666-4666-8666-666666666666',
			employeeCode: 'WH-011',
			email: 'warehouse11@vcm.test',
			phone: inactiveEmailOwner.email,
		};
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [
			{ ...activePhoneOwner, passwordHash },
			{ ...inactiveEmailOwner, passwordHash },
		]);
		const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
			async () => ({ id: 'token-id' }),
		);
		const database = createFakeDatabaseService({
			employeeFindMany,
			refreshTokenCreate,
		});
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: LOGIN_URL,
				payload: {
					identifier: inactiveEmailOwner.email,
					password: TEST_PASSWORD,
				},
			});

			expect(response.statusCode).toBe(401);
			expect(response.json<{ message: string }>().message).toBe('Invalid credentials');
			expect(refreshTokenCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects wrong passwords, unknown accounts, and inactive accounts with 401', async () => {
		for (const scenario of ['wrong-password', 'unknown', 'inactive'] as const) {
			const employeeFindMany = vi.fn<EmployeeFindMany>(async () => {
				if (scenario === 'unknown') {
					return [];
				}
				return [
					{
						...employeeRow,
						passwordHash,
						isActive: scenario !== 'inactive',
					},
				];
			});
			const refreshTokenCreate = vi.fn<(args: RefreshTokenCreateArgs) => Promise<unknown>>(
				async () => ({ id: 'token-id' }),
			);
			const database = createFakeDatabaseService({
				employeeFindMany,
				refreshTokenCreate,
			});
			const app = await buildApp({ database, redis: createFakeRedisService() });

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
		const app = await buildApp({
			database: createFakeDatabaseService(),
			redis: createFakeRedisService(),
		});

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
		const app = await buildApp({
			database: createFakeDatabaseService(),
			redis: createFakeRedisService(),
		});

		try {
			const response = await app.inject({ method: 'POST', url: '/register' });

			expect(response.statusCode).toBe(404);
		} finally {
			await app.close();
		}
	});
});
