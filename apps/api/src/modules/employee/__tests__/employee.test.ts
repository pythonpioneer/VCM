import { EmployeeRole } from '@vcm/database/client';
import { describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import { verifyPassword } from '#/lib/auth/password.ts';
import {
	createFakeDatabaseService,
	type EmployeeCount,
	type EmployeeCreate,
	type EmployeeFindMany,
	type EmployeeFindUnique,
	type LocationFindUnique,
} from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';
import {
	EMPLOYEE_LIST_CACHE_PREFIX,
	EMPLOYEE_LIST_CACHE_TTL_SECONDS,
	EMPLOYEE_ME_CACHE_PREFIX,
	EMPLOYEE_ME_CACHE_TTL_SECONDS,
} from '../employee.cache.ts';

const { default: buildApp } = await import('#/app.ts');

const JSON_CONTENT_TYPE = /^application\/json/;

const employeeRow = {
	id: '11111111-1111-4111-8111-111111111111',
	employeeCode: 'ADM-001',
	name: 'Rajesh Menon',
	email: 'admin@vcm.test',
	passwordHash: 'test-password-hash-must-not-leak',
	// biome-ignore lint/nursery/noNull: optional employee phone is stored as SQL NULL.
	phone: null,
	qrCode: '22222222-2222-4222-8222-222222222222',
	role: EmployeeRole.ADMIN,
	// biome-ignore lint/nursery/noNull: global-role employees have no assigned location.
	locationId: null,
	isActive: true,
	createdAt: new Date('2026-12-25T00:00:00.000Z'),
	updatedAt: new Date('2026-12-25T00:05:00.000Z'),
};

const publicEmployee = {
	id: employeeRow.id,
	employeeCode: employeeRow.employeeCode,
	name: employeeRow.name,
	email: employeeRow.email,
	// biome-ignore lint/nursery/noNull: expected response preserves nullable phone.
	phone: null,
	role: EmployeeRole.ADMIN,
	// biome-ignore lint/nursery/noNull: expected response preserves nullable locationId.
	locationId: null,
	// biome-ignore lint/nursery/noNull: expected response preserves nullable location name.
	locationName: null,
	isActive: true,
	createdAt: '2026-12-25T00:00:00.000Z',
	updatedAt: '2026-12-25T00:05:00.000Z',
};

function createAccessToken(options?: {
	role?: EmployeeRole;
	now?: number;
	ttlSeconds?: number;
}): string {
	return signAccessToken(
		{ sub: employeeRow.id, role: options?.role ?? EmployeeRole.WAREHOUSE_EMPLOYEE },
		{
			secret: env.JWT_ACCESS_SECRET,
			ttlSeconds: options?.ttlSeconds ?? 900,
			now: options?.now,
		},
	).token;
}

function bearerHeaders(token: string): { authorization: string } {
	return { authorization: `Bearer ${token}` };
}

describe('employee routes', () => {
	it('returns employees for roles with read-any permission without critical information', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
			});

			expect(response.statusCode).toBe(200);
			expect(String(response.headers['content-type'])).toMatch(JSON_CONTENT_TYPE);
			expect(response.json()).toEqual({ employees: [publicEmployee], total: 1 });
			expect(response.body).not.toContain('passwordHash');
			expect(response.body).not.toContain('qrCode');
			expect(response.body).not.toContain(employeeRow.passwordHash);
			expect(response.body).not.toContain(employeeRow.qrCode);

			expect(employeeFindMany).toHaveBeenCalledTimes(1);
			expect(employeeCount).toHaveBeenCalledWith({ where: {} });
			expect(employeeFindMany.mock.calls[0]?.[0].orderBy).toEqual({
				employeeCode: 'asc',
			});
			expect(employeeFindMany.mock.calls[0]?.[0].select).toEqual({
				id: true,
				employeeCode: true,
				name: true,
				email: true,
				phone: true,
				role: true,
				locationId: true,
				location: { select: { name: true } },
				isActive: true,
				createdAt: true,
				updatedAt: true,
			});
		} finally {
			await app.close();
		}
	});

	it('returns employees for operations manager', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(
					createAccessToken({ role: EmployeeRole.OPERATIONS_MANAGER }),
				),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ employees: [publicEmployee], total: 1 });
		} finally {
			await app.close();
		}
	});

	it('caches repeated employee list requests for 15 minutes', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });

		try {
			const headers = bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN }));
			const firstResponse = await app.inject({ method: 'GET', url: '/employees', headers });
			const secondResponse = await app.inject({ method: 'GET', url: '/employees', headers });

			expect(firstResponse.statusCode).toBe(200);
			expect(secondResponse.statusCode).toBe(200);
			expect(secondResponse.json()).toEqual(firstResponse.json());
			expect(employeeFindMany).toHaveBeenCalledTimes(1);
			expect(employeeCount).toHaveBeenCalledTimes(1);
			expect(redis.store.size).toBe(1);
			const cacheKey = [...redis.store.keys()][0];
			expect(cacheKey?.startsWith(EMPLOYEE_LIST_CACHE_PREFIX)).toBe(true);
			expect(redis.setCalls[0]?.options).toEqual({
				expiration: { type: 'EX', value: EMPLOYEE_LIST_CACHE_TTL_SECONDS },
			});
		} finally {
			await app.close();
		}
	});

	it('caches normalized filter combinations under separate keys', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });

		try {
			const headers = bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN }));
			const firstResponse = await app.inject({
				method: 'GET',
				url: '/employees',
				query: { search: ' Rajesh ' },
				headers,
			});
			const secondResponse = await app.inject({
				method: 'GET',
				url: '/employees',
				query: { search: 'Rajesh' },
				headers,
			});
			const filteredResponse = await app.inject({
				method: 'GET',
				url: '/employees',
				query: { search: 'Rajesh', locationCode: 'WH-GGN' },
				headers,
			});

			expect(firstResponse.statusCode).toBe(200);
			expect(secondResponse.statusCode).toBe(200);
			expect(filteredResponse.statusCode).toBe(200);
			expect(employeeFindMany).toHaveBeenCalledTimes(2);
			expect(employeeCount).toHaveBeenCalledTimes(2);
			expect(redis.store.size).toBe(2);
		} finally {
			await app.close();
		}
	});

	it('falls back to the database when redis caching fails', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const redis = createFakeRedisService({
			getError: new Error('redis unavailable'),
			setError: new Error('redis unavailable'),
		});
		const app = await buildApp({ database, redis });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ employees: [publicEmployee], total: 1 });
			expect(employeeFindMany).toHaveBeenCalledTimes(1);
			expect(redis.getCalls).toHaveLength(1);
			expect(redis.setCalls).toHaveLength(1);
		} finally {
			await app.close();
		}
	});

	it('accepts the access token from the HttpOnly cookie', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => []);
		const employeeCount = vi.fn<EmployeeCount>(async () => 0);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: {
					cookie: `vcm_access_token=${encodeURIComponent(
						createAccessToken({ role: EmployeeRole.ADMIN }),
					)}`,
				},
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ employees: [], total: 0 });
		} finally {
			await app.close();
		}
	});

	it('returns an empty list when there are no employees', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => []);
		const employeeCount = vi.fn<EmployeeCount>(async () => 0);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ employees: [], total: 0 });
		} finally {
			await app.close();
		}
	});

	it('searches employees by name or email', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees?search=rajesh',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ employees: [publicEmployee], total: 1 });
			const expectedWhere = {
				OR: [
					{ name: { contains: 'rajesh', mode: 'insensitive' } },
					{ email: { contains: 'rajesh', mode: 'insensitive' } },
				],
			};
			expect(employeeFindMany.mock.calls[0]?.[0].where).toEqual(expectedWhere);
			expect(employeeCount).toHaveBeenCalledWith({ where: expectedWhere });
		} finally {
			await app.close();
		}
	});

	it('filters employees by location code and name', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees?locationCode=wh-ggn&locationName=gurgaon',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ employees: [publicEmployee], total: 1 });
			const expectedWhere = {
				location: {
					is: {
						code: { equals: 'wh-ggn', mode: 'insensitive' },
						name: { contains: 'gurgaon', mode: 'insensitive' },
					},
				},
			};
			expect(employeeFindMany.mock.calls[0]?.[0].where).toEqual(expectedWhere);
			expect(employeeCount).toHaveBeenCalledWith({ where: expectedWhere });
		} finally {
			await app.close();
		}
	});

	it('combines search with location filters and trims query values', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 3);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				query: { search: ' Rajesh ', locationCode: ' WH-GGN ' },
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ employees: [publicEmployee], total: 3 });
			expect(employeeFindMany.mock.calls[0]?.[0].where).toEqual({
				OR: [
					{ name: { contains: 'Rajesh', mode: 'insensitive' } },
					{ email: { contains: 'Rajesh', mode: 'insensitive' } },
				],
				location: {
					is: {
						code: { equals: 'WH-GGN', mode: 'insensitive' },
					},
				},
			});
		} finally {
			await app.close();
		}
	});

	it('returns 400 for an invalid list query', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: `/employees?search=${'a'.repeat(255)}`,
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
			});

			expect(response.statusCode).toBe(400);
			expect(employeeFindMany).not.toHaveBeenCalled();
			expect(employeeCount).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects requests without an access token', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({ method: 'GET', url: '/employees' });

			expect(response.statusCode).toBe(401);
			expect(response.json()).toMatchObject({ message: 'Access token is required' });
			expect(employeeFindMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('does not fall back to a cookie when the Authorization header is malformed', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: {
					authorization: 'Basic not-a-bearer-token',
					cookie: `vcm_access_token=${encodeURIComponent(createAccessToken())}`,
				},
			});

			expect(response.statusCode).toBe(401);
			expect(employeeFindMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects malformed and expired access tokens', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const invalidResponse = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders('not-a-valid-token'),
			});
			expect(invalidResponse.statusCode).toBe(401);
			expect(invalidResponse.json()).toMatchObject({
				message: 'Invalid or expired access token',
			});

			const expiredResponse = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(
					createAccessToken({ now: Date.now() - 120_000, ttlSeconds: 60 }),
				),
			});
			expect(expiredResponse.statusCode).toBe(401);
			expect(expiredResponse.json()).toMatchObject({
				message: 'Invalid or expired access token',
			});

			expect(employeeFindMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects access tokens with an unknown role', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(
					signAccessToken(
						{ sub: employeeRow.id, role: 'UNKNOWN_ROLE' },
						{ secret: env.JWT_ACCESS_SECRET, ttlSeconds: 900 },
					).token,
				),
			});

			expect(response.statusCode).toBe(401);
			expect(response.json()).toMatchObject({ message: 'Invalid access token' });
			expect(employeeFindMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 403 when role cannot read all employees', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const employeeCount = vi.fn<EmployeeCount>(async () => 1);
		const database = createFakeDatabaseService({ employeeFindMany, employeeCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.VIEWER })),
			});

			expect(response.statusCode).toBe(403);
			expect(employeeFindMany).not.toHaveBeenCalled();
			expect(employeeCount).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});
});

describe('create employee route', () => {
	const locationId = '44444444-4444-4444-8444-444444444444';
	const password = 'test-password-123';
	// biome-ignore lint/security/noSecrets: fictional test phone number.
	const phone = '+919876543211';
	const createdEmployee = {
		id: '33333333-3333-4333-8333-333333333333',
		employeeCode: 'WH-099',
		name: 'New Employee',
		email: 'new.employee@vcm.test',
		phone,
		role: EmployeeRole.WAREHOUSE_EMPLOYEE,
		locationId,
		isActive: true,
		createdAt: new Date('2026-12-26T00:00:00.000Z'),
		updatedAt: new Date('2026-12-26T00:00:00.000Z'),
	};
	const createPayload = {
		employeeCode: 'WH-099',
		name: 'New Employee',
		email: 'new.employee@vcm.test',
		password,
		role: EmployeeRole.WAREHOUSE_EMPLOYEE,
		locationId,
	};

	it('creates an employee for an admin and returns the public projection', async () => {
		const employeeCreate = vi.fn<EmployeeCreate>(async () => createdEmployee);
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => ({
			id: locationId,
			type: 'WAREHOUSE',
			isActive: true,
		}));
		const database = createFakeDatabaseService({ employeeCreate, locationFindUnique });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
				payload: {
					...createPayload,
					employeeCode: '  wh-099  ',
					name: '  New Employee  ',
					email: 'NEW.EMPLOYEE@VCM.TEST',
					phone: ` ${phone} `,
				},
			});

			expect(response.statusCode).toBe(201);
			expect(response.json()).toEqual({
				...createdEmployee,
				locationName: null,
				createdAt: '2026-12-26T00:00:00.000Z',
				updatedAt: '2026-12-26T00:00:00.000Z',
			});
			expect(response.body).not.toContain('passwordHash');
			expect(response.body).not.toContain('qrCode');
			expect(locationFindUnique).toHaveBeenCalledWith({
				where: { id: locationId },
				select: { id: true, type: true, isActive: true },
			});

			const createArgs = employeeCreate.mock.calls[0]?.[0];
			expect(createArgs?.data).toMatchObject({
				employeeCode: 'WH-099',
				name: 'New Employee',
				email: 'new.employee@vcm.test',
				phone,
				role: EmployeeRole.WAREHOUSE_EMPLOYEE,
				locationId,
			});
			expect(createArgs?.data.passwordHash).not.toBe(password);
			await expect(
				verifyPassword(password, createArgs?.data.passwordHash ?? ''),
			).resolves.toBe(true);
			expect(createArgs?.select).toEqual({
				id: true,
				employeeCode: true,
				name: true,
				email: true,
				phone: true,
				role: true,
				locationId: true,
				location: { select: { name: true } },
				isActive: true,
				createdAt: true,
				updatedAt: true,
			});
		} finally {
			await app.close();
		}
	});

	it('invalidates cached employee lists after creating an employee', async () => {
		const employeeFindMany = vi
			.fn<EmployeeFindMany>()
			.mockResolvedValueOnce([employeeRow])
			.mockResolvedValueOnce([employeeRow, createdEmployee]);
		const employeeCount = vi
			.fn<EmployeeCount>()
			.mockResolvedValueOnce(1)
			.mockResolvedValueOnce(2);
		const employeeCreate = vi.fn<EmployeeCreate>(async () => createdEmployee);
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => ({
			id: locationId,
			type: 'WAREHOUSE',
			isActive: true,
		}));
		const database = createFakeDatabaseService({
			employeeFindMany,
			employeeCount,
			employeeCreate,
			locationFindUnique,
		});
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });
		const adminHeaders = bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN }));

		try {
			const initialResponse = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: adminHeaders,
			});
			expect(initialResponse.statusCode).toBe(200);
			expect(initialResponse.json()).toEqual({ employees: [publicEmployee], total: 1 });
			expect(redis.store.size).toBe(1);

			const createResponse = await app.inject({
				method: 'POST',
				url: '/employees',
				headers: adminHeaders,
				payload: createPayload,
			});
			expect(createResponse.statusCode).toBe(201);
			expect(redis.store.size).toBe(0);
			expect(redis.deletedKeys).toHaveLength(1);
			expect(redis.deletedKeys[0]?.startsWith(EMPLOYEE_LIST_CACHE_PREFIX)).toBe(true);

			const refreshedResponse = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: adminHeaders,
			});
			expect(refreshedResponse.statusCode).toBe(200);
			expect(refreshedResponse.json()).toEqual({
				employees: [
					publicEmployee,
					{
						...createdEmployee,
						locationName: null,
						createdAt: '2026-12-26T00:00:00.000Z',
						updatedAt: '2026-12-26T00:00:00.000Z',
					},
				],
				total: 2,
			});
			expect(employeeFindMany).toHaveBeenCalledTimes(2);
			expect(employeeCount).toHaveBeenCalledTimes(2);
			expect(redis.store.size).toBe(1);
		} finally {
			await app.close();
		}
	});

	it('creates an employee even when cache invalidation fails', async () => {
		const employeeCreate = vi.fn<EmployeeCreate>(async () => createdEmployee);
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => ({
			id: locationId,
			type: 'WAREHOUSE',
			isActive: true,
		}));
		const database = createFakeDatabaseService({ employeeCreate, locationFindUnique });
		const redis = createFakeRedisService({ scanError: new Error('scan unavailable') });
		const app = await buildApp({ database, redis });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
				payload: createPayload,
			});

			expect(response.statusCode).toBe(201);
			expect(employeeCreate).toHaveBeenCalledTimes(1);
			expect(redis.ensureConnectedCalls).toBe(1);
		} finally {
			await app.close();
		}
	});

	it('returns 403 for a non-admin employee', async () => {
		const employeeCreate = vi.fn<EmployeeCreate>(async () => createdEmployee);
		const database = createFakeDatabaseService({ employeeCreate });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/employees',
				headers: bearerHeaders(
					createAccessToken({ role: EmployeeRole.OPERATIONS_MANAGER }),
				),
				payload: createPayload,
			});

			expect(response.statusCode).toBe(403);
			expect(response.json()).toMatchObject({ message: 'Insufficient permissions' });
			expect(employeeCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 401 when unauthenticated', async () => {
		const employeeCreate = vi.fn<EmployeeCreate>(async () => createdEmployee);
		const database = createFakeDatabaseService({ employeeCreate });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/employees',
				payload: createPayload,
			});

			expect(response.statusCode).toBe(401);
			expect(employeeCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 400 for an invalid create payload', async () => {
		const employeeCreate = vi.fn<EmployeeCreate>(async () => createdEmployee);
		const database = createFakeDatabaseService({ employeeCreate });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
				payload: {
					employeeCode: 'WH-099',
					name: 'New Employee',
					email: 'not-an-email',
					password: 'short',
					role: 'UNKNOWN_ROLE',
					locationId: 'not-a-uuid',
				},
			});

			expect(response.statusCode).toBe(400);
			expect(employeeCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 400 when the location does not exist or is inactive', async () => {
		const employeeCreate = vi.fn<EmployeeCreate>(async () => createdEmployee);
		const locationFindUnique = vi.fn<LocationFindUnique>();
		locationFindUnique
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce({ id: locationId, isActive: false });
		const database = createFakeDatabaseService({ employeeCreate, locationFindUnique });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const headers = bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN }));
			const missingLocationResponse = await app.inject({
				method: 'POST',
				url: '/employees',
				headers,
				payload: createPayload,
			});
			const inactiveLocationResponse = await app.inject({
				method: 'POST',
				url: '/employees',
				headers,
				payload: createPayload,
			});

			for (const response of [missingLocationResponse, inactiveLocationResponse]) {
				expect(response.statusCode).toBe(400);
				expect(response.json()).toMatchObject({
					message: 'Location not found or inactive',
				});
			}
			expect(employeeCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 409 when the employee code, email, or phone already exists', async () => {
		const employeeCreate = vi.fn<EmployeeCreate>(async () => {
			const error = new Error('Unique constraint failed');
			Object.assign(error, { code: 'P2002' });
			throw error;
		});
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => ({
			id: locationId,
			type: 'WAREHOUSE',
			isActive: true,
		}));
		const database = createFakeDatabaseService({ employeeCreate, locationFindUnique });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/employees',
				headers: bearerHeaders(createAccessToken({ role: EmployeeRole.ADMIN })),
				payload: createPayload,
			});

			expect(response.statusCode).toBe(409);
			expect(response.json()).toMatchObject({
				message: 'Employee code, email, or phone already exists',
			});
		} finally {
			await app.close();
		}
	});
});

describe('current employee route', () => {
	it('returns the authenticated employee without critical information', async () => {
		const employeeFindUnique = vi.fn<EmployeeFindUnique>(async () => employeeRow);
		const database = createFakeDatabaseService({ employeeFindUnique });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees/me',
				headers: bearerHeaders(
					createAccessToken({ role: EmployeeRole.WAREHOUSE_EMPLOYEE }),
				),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual(publicEmployee);
			expect(response.body).not.toContain('passwordHash');
			expect(response.body).not.toContain('qrCode');
			expect(employeeFindUnique).toHaveBeenCalledWith({
				where: { id: employeeRow.id },
				select: {
					id: true,
					employeeCode: true,
					name: true,
					email: true,
					phone: true,
					role: true,
					locationId: true,
					location: { select: { name: true } },
					isActive: true,
					createdAt: true,
					updatedAt: true,
				},
			});
		} finally {
			await app.close();
		}
	});

	it('caches the current employee profile for 6 hours', async () => {
		const employeeFindUnique = vi.fn<EmployeeFindUnique>(async () => employeeRow);
		const database = createFakeDatabaseService({ employeeFindUnique });
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });

		try {
			const headers = bearerHeaders(
				createAccessToken({ role: EmployeeRole.WAREHOUSE_EMPLOYEE }),
			);
			const firstResponse = await app.inject({
				method: 'GET',
				url: '/employees/me',
				headers,
			});
			const secondResponse = await app.inject({
				method: 'GET',
				url: '/employees/me',
				headers,
			});

			expect(firstResponse.statusCode).toBe(200);
			expect(secondResponse.statusCode).toBe(200);
			expect(secondResponse.json()).toEqual(publicEmployee);
			expect(employeeFindUnique).toHaveBeenCalledTimes(1);
			expect(EMPLOYEE_ME_CACHE_TTL_SECONDS).toBe(21_600);
			expect(redis.store.has(`${EMPLOYEE_ME_CACHE_PREFIX}${employeeRow.id}`)).toBe(true);
			expect(redis.setCalls[0]?.options).toEqual({
				expiration: { type: 'EX', value: 21_600 },
			});
		} finally {
			await app.close();
		}
	});

	it('falls back to the database when redis profile caching fails', async () => {
		const employeeFindUnique = vi.fn<EmployeeFindUnique>(async () => employeeRow);
		const database = createFakeDatabaseService({ employeeFindUnique });
		const redis = createFakeRedisService({
			getError: new Error('redis unavailable'),
			setError: new Error('redis unavailable'),
		});
		const app = await buildApp({ database, redis });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees/me',
				headers: bearerHeaders(
					createAccessToken({ role: EmployeeRole.WAREHOUSE_EMPLOYEE }),
				),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual(publicEmployee);
			expect(employeeFindUnique).toHaveBeenCalledTimes(1);
			expect(redis.getCalls).toHaveLength(1);
			expect(redis.setCalls).toHaveLength(1);
		} finally {
			await app.close();
		}
	});

	it('returns 401 when unauthenticated', async () => {
		const employeeFindUnique = vi.fn<EmployeeFindUnique>(async () => employeeRow);
		const database = createFakeDatabaseService({ employeeFindUnique });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({ method: 'GET', url: '/employees/me' });

			expect(response.statusCode).toBe(401);
			expect(employeeFindUnique).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 401 when the employee is missing or inactive', async () => {
		const employeeFindUnique = vi.fn<EmployeeFindUnique>();
		employeeFindUnique
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce({ ...employeeRow, isActive: false });
		const database = createFakeDatabaseService({ employeeFindUnique });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const headers = bearerHeaders(
				createAccessToken({ role: EmployeeRole.WAREHOUSE_EMPLOYEE }),
			);
			const missingResponse = await app.inject({
				method: 'GET',
				url: '/employees/me',
				headers,
			});
			const inactiveResponse = await app.inject({
				method: 'GET',
				url: '/employees/me',
				headers,
			});

			for (const response of [missingResponse, inactiveResponse]) {
				expect(response.statusCode).toBe(401);
				expect(response.json()).toMatchObject({
					message: 'Employee account not found or inactive',
				});
			}
		} finally {
			await app.close();
		}
	});
});
