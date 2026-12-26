import { EmployeeRole } from '@vcm/database/client';
import { describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import {
	createFakeDatabaseService,
	type EmployeeFindMany,
} from '../../../__tests__/helpers/database.ts';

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
	it('returns employees for any authenticated role without critical information', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(
					createAccessToken({ role: EmployeeRole.WAREHOUSE_EMPLOYEE }),
				),
			});

			expect(response.statusCode).toBe(200);
			expect(String(response.headers['content-type'])).toMatch(JSON_CONTENT_TYPE);
			expect(response.json()).toEqual([publicEmployee]);
			expect(response.body).not.toContain('passwordHash');
			expect(response.body).not.toContain('qrCode');
			expect(response.body).not.toContain(employeeRow.passwordHash);
			expect(response.body).not.toContain(employeeRow.qrCode);

			expect(employeeFindMany).toHaveBeenCalledTimes(1);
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
				isActive: true,
				createdAt: true,
				updatedAt: true,
			});
		} finally {
			await app.close();
		}
	});

	it('accepts the access token from the HttpOnly cookie', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => []);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: {
					cookie: `vcm_access_token=${encodeURIComponent(createAccessToken())}`,
				},
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual([]);
		} finally {
			await app.close();
		}
	});

	it('returns an empty list when there are no employees', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => []);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/employees',
				headers: bearerHeaders(createAccessToken()),
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual([]);
		} finally {
			await app.close();
		}
	});

	it('rejects requests without an access token', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database });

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
		const app = await buildApp({ database });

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
		const app = await buildApp({ database });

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
		const app = await buildApp({ database });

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
});
