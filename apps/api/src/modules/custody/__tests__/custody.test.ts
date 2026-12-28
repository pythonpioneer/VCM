import {
	CustodyType,
	EmployeeRole,
	HandoverStatus,
	LocationType,
	VehicleStatus,
} from '@vcm/database/client';
import { describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import { createFakeDatabaseService } from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';

const { default: buildApp } = await import('#/app.ts');

const adminId = '11111111-1111-4111-8111-111111111111';
const runnerId = '22222222-2222-4222-8222-222222222222';
const vehicleId = '33333333-3333-4333-8333-333333333333';
const warehouseId = '44444444-4444-4444-8444-444444444444';
const locationEmployeeId = '55555555-5555-4555-8555-555555555555';

function token(sub: string, role: EmployeeRole, locationId: string | null = null): string {
	return signAccessToken(
		{ sub, role, locationId },
		{ secret: env.JWT_ACCESS_SECRET, ttlSeconds: 900 },
	).token;
}

describe('custody handover routes', () => {
	it('creates a pending location handover without changing vehicle custody/status', async () => {
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: warehouseId,
			currentCustodianId: null,
		}));
		const locationFindUnique = vi.fn(async () => ({
			id: '66666666-6666-4666-8666-666666666666',
			type: LocationType.WORKSHOP,
			isActive: true,
		}));
		const vehicleHandoverCreate = vi.fn(async (args: any) => ({
			id: '77777777-7777-4777-8777-777777777777',
			vehicleId: args.data.vehicleId,
			status: HandoverStatus.PENDING,
		}));

		const database = createFakeDatabaseService({
			vehicleFindUnique,
			locationFindUnique,
			vehicleHandoverCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: { authorization: `Bearer ${token(adminId, EmployeeRole.ADMIN)}` },
				payload: {
					vehicleId,
					toType: 'LOCATION',
					toLocationId: '66666666-6666-4666-8666-666666666666',
					remarks: '  needs repair  ',
				},
			});

			expect(response.statusCode).toBe(201);
			expect(response.json()).toEqual({
				success: true,
				data: {
					id: '77777777-7777-4777-8777-777777777777',
					vehicleId,
					status: 'PENDING',
				},
			});
			expect(vehicleHandoverCreate).toHaveBeenCalledWith({
				data: {
					vehicleId,
					fromType: CustodyType.LOCATION,
					fromLocationId: warehouseId,
					fromEmployeeId: null,
					toType: CustodyType.LOCATION,
					toLocationId: '66666666-6666-4666-8666-666666666666',
					toEmployeeId: null,
					initiatedById: adminId,
					remarks: 'needs repair',
					status: HandoverStatus.PENDING,
				},
				select: { id: true, vehicleId: true, status: true },
			});
		} finally {
			await app.close();
		}
	});

	it('rejects duplicate pending handover as conflict', async () => {
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: warehouseId,
			currentCustodianId: null,
		}));
		const employeeFindUnique = vi.fn(async () => ({
			id: runnerId,
			role: EmployeeRole.RUNNER,
			isActive: true,
		}));
		const vehicleHandoverCreate = vi.fn(async () => {
			throw { code: 'P2002' };
		});

		const database = createFakeDatabaseService({
			vehicleFindUnique,
			employeeFindUnique,
			vehicleHandoverCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: { authorization: `Bearer ${token(adminId, EmployeeRole.ADMIN)}` },
				payload: { vehicleId, toType: 'EMPLOYEE', toEmployeeId: runnerId },
			});

			expect(response.statusCode).toBe(409);
			expect(response.json()).toMatchObject({
				message: 'A pending handover already exists for this vehicle',
			});
		} finally {
			await app.close();
		}
	});

	it('forbids location employee initiating handover for another location vehicle', async () => {
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: warehouseId,
			currentCustodianId: null,
		}));

		const database = createFakeDatabaseService({ vehicleFindUnique } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: {
					authorization: `Bearer ${token(locationEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, '99999999-9999-4999-8999-999999999999')}`,
				},
				payload: { vehicleId, toType: 'EMPLOYEE', toEmployeeId: runnerId },
			});

			expect(response.statusCode).toBe(403);
		} finally {
			await app.close();
		}
	});

	it('rejects customer-location destination', async () => {
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: warehouseId,
			currentCustodianId: null,
		}));
		const locationFindUnique = vi.fn(async () => ({
			id: '88888888-8888-4888-8888-888888888888',
			type: LocationType.CUSTOMER,
			isActive: true,
		}));

		const database = createFakeDatabaseService({
			vehicleFindUnique,
			locationFindUnique,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: { authorization: `Bearer ${token(adminId, EmployeeRole.ADMIN)}` },
				payload: {
					vehicleId,
					toType: 'LOCATION',
					toLocationId: '88888888-8888-4888-8888-888888888888',
				},
			});

			expect(response.statusCode).toBe(400);
			expect(response.json()).toMatchObject({
				message: 'Customer transfers must use the sales workflow',
			});
		} finally {
			await app.close();
		}
	});
});
