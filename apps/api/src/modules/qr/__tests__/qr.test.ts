import { EmployeeRole } from '@vcm/database/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import { createFakeDatabaseService } from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';

const { default: buildApp } = await import('#/app.ts');

const registrationNumber = 'DL01AB1234';
const employeeId = '22222222-2222-4222-8222-222222222222';
const locationId = '44444444-4444-4444-8444-444444444444';

function token(sub: string, role: EmployeeRole, employeeLocationId: string | null = null): string {
	return signAccessToken(
		{ sub, role, locationId: employeeLocationId },
		{ secret: env.JWT_ACCESS_SECRET, ttlSeconds: 900 },
	).token;
}

describe('QR routes', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('returns vehicle QR payload for admin and operations manager using registration number', async () => {
		const roles = [EmployeeRole.ADMIN, EmployeeRole.OPERATIONS_MANAGER] as const;
		for (const role of roles) {
			const vehicleFindFirst = vi.fn(async () => ({
				id: '33333333-3333-4333-8333-333333333333',
			}));
			const database = createFakeDatabaseService({ vehicleFindFirst } as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });
			try {
				const response = await app.inject({
					method: 'GET',
					url: `/qr/vehicles/${registrationNumber}`,
					headers: { authorization: `Bearer ${token(employeeId, role)}` },
				});
				expect(response.statusCode).toBe(200);
				expect(response.json()).toEqual({ qrCode: '33333333-3333-4333-8333-333333333333' });
				expect(vehicleFindFirst).toHaveBeenCalledWith({
					where: {
						registrationNumber: { equals: registrationNumber, mode: 'insensitive' },
					},
					select: { id: true },
				});
			} finally {
				await app.close();
			}
		}
	});

	it('returns employee and location QR payloads for admin', async () => {
		const employeeFindUnique = vi.fn(async () => ({ id: employeeId }));
		const locationFindUnique = vi.fn(async () => ({ id: locationId }));
		const database = createFakeDatabaseService({
			employeeFindUnique,
			locationFindUnique,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });
		try {
			const employeeResponse = await app.inject({
				method: 'GET',
				url: `/qr/employees/${employeeId}`,
				headers: { authorization: `Bearer ${token(employeeId, EmployeeRole.ADMIN)}` },
			});
			expect(employeeResponse.statusCode).toBe(200);
			expect(employeeResponse.json()).toEqual({ qrCode: employeeId });

			const locationResponse = await app.inject({
				method: 'GET',
				url: `/qr/locations/${locationId}`,
				headers: { authorization: `Bearer ${token(employeeId, EmployeeRole.ADMIN)}` },
			});
			expect(locationResponse.statusCode).toBe(200);
			expect(locationResponse.json()).toEqual({ qrCode: locationId });
		} finally {
			await app.close();
		}
	});

	it('rejects unauthorized and forbidden QR requests', async () => {
		const database = createFakeDatabaseService({
			vehicleFindFirst: vi.fn(async () => ({ registrationNumber })),
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });
		try {
			const unauth = await app.inject({
				method: 'GET',
				url: `/qr/vehicles/${registrationNumber}`,
			});
			expect(unauth.statusCode).toBe(401);

			const forbiddenRoles = [
				EmployeeRole.WAREHOUSE_EMPLOYEE,
				EmployeeRole.RUNNER,
				EmployeeRole.WORKSHOP_EMPLOYEE,
				EmployeeRole.SHOWROOM_EMPLOYEE,
				EmployeeRole.VIEWER,
			];
			const responses = await Promise.all(
				forbiddenRoles.map((role) =>
					app.inject({
						method: 'GET',
						url: `/qr/vehicles/${registrationNumber}`,
						headers: { authorization: `Bearer ${token(employeeId, role, locationId)}` },
					}),
				),
			);
			for (const response of responses) {
				expect(response.statusCode).toBe(403);
			}
		} finally {
			await app.close();
		}
	});

	it('returns 404 when an entity does not exist and 400 for invalid id', async () => {
		const database = createFakeDatabaseService({
			vehicleFindFirst: vi.fn(async () => null),
			employeeFindUnique: vi.fn(async () => null),
			locationFindUnique: vi.fn(async () => null),
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });
		try {
			const missing = await app.inject({
				method: 'GET',
				url: `/qr/vehicles/${registrationNumber}`,
				headers: { authorization: `Bearer ${token(employeeId, EmployeeRole.ADMIN)}` },
			});
			expect(missing.statusCode).toBe(404);

			const invalid = await app.inject({
				method: 'GET',
				url: '/qr/employees/not-a-uuid',
				headers: { authorization: `Bearer ${token(employeeId, EmployeeRole.ADMIN)}` },
			});
			expect(invalid.statusCode).toBe(400);

			const invalidVehicleRc = await app.inject({
				method: 'GET',
				url: '/qr/vehicles/DL-01-AB-1234',
				headers: { authorization: `Bearer ${token(employeeId, EmployeeRole.ADMIN)}` },
			});
			expect(invalidVehicleRc.statusCode).toBe(400);
		} finally {
			await app.close();
		}
	});
});
