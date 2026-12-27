import { EmployeeRole, LocationType } from '@vcm/database/client';
import { describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import {
	createFakeDatabaseService,
	type LocationCount,
	type LocationFindMany,
} from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';

const { default: buildApp } = await import('#/app.ts');

const employeeId = '11111111-1111-4111-8111-111111111111';

const locationRow = {
	id: '55555555-5555-4555-8555-555555555555',
	code: 'WH-GGN',
	name: 'Warehouse - Gurgaon',
	type: LocationType.WAREHOUSE,
	isActive: true,
	createdAt: new Date('2026-12-25T00:00:00.000Z'),
	updatedAt: new Date('2026-12-25T00:05:00.000Z'),
};

const publicLocation = {
	id: locationRow.id,
	code: locationRow.code,
	name: locationRow.name,
	type: LocationType.WAREHOUSE,
	isActive: true,
	createdAt: '2026-12-25T00:00:00.000Z',
	updatedAt: '2026-12-25T00:05:00.000Z',
};

function createAccessToken(role: EmployeeRole = EmployeeRole.WAREHOUSE_EMPLOYEE): string {
	return signAccessToken(
		{ sub: employeeId, role },
		{ secret: env.JWT_ACCESS_SECRET, ttlSeconds: 900 },
	).token;
}

describe('location routes', () => {
	it('returns locations and total count for an authenticated employee', async () => {
		const locationFindMany = vi.fn<LocationFindMany>(async () => [locationRow]);
		const locationCount = vi.fn<LocationCount>(async () => 1);
		const database = createFakeDatabaseService({ locationFindMany, locationCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/locations',
				headers: { authorization: `Bearer ${createAccessToken()}` },
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({
				locations: [publicLocation],
				total: 1,
			});
			expect(locationFindMany).toHaveBeenCalledWith({
				select: {
					id: true,
					code: true,
					name: true,
					type: true,
					isActive: true,
					createdAt: true,
					updatedAt: true,
				},
				orderBy: { code: 'asc' },
			});
			expect(locationCount).toHaveBeenCalledTimes(1);
		} finally {
			await app.close();
		}
	});

	it('returns an empty location list when there are no locations', async () => {
		const locationFindMany = vi.fn<LocationFindMany>(async () => []);
		const locationCount = vi.fn<LocationCount>(async () => 0);
		const database = createFakeDatabaseService({ locationFindMany, locationCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/locations',
				headers: { authorization: `Bearer ${createAccessToken()}` },
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ locations: [], total: 0 });
		} finally {
			await app.close();
		}
	});

	it('caches location list for 6 hours (TTL-only)', async () => {
		const locationFindMany = vi.fn<LocationFindMany>(async () => [locationRow]);
		const locationCount = vi.fn<LocationCount>(async () => 1);
		const database = createFakeDatabaseService({ locationFindMany, locationCount });
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });

		try {
			const headers = { authorization: `Bearer ${createAccessToken()}` };
			const first = await app.inject({ method: 'GET', url: '/locations', headers });
			const second = await app.inject({ method: 'GET', url: '/locations', headers });

			expect(first.statusCode).toBe(200);
			expect(second.statusCode).toBe(200);
			expect(locationFindMany).toHaveBeenCalledTimes(1);
			expect(locationCount).toHaveBeenCalledTimes(1);
			expect(redis.setCalls).toHaveLength(1);
			expect(redis.setCalls[0]?.options).toEqual({
				expiration: { type: 'EX', value: 21600 },
			});
		} finally {
			await app.close();
		}
	});

	it('rejects unauthenticated requests', async () => {
		const locationFindMany = vi.fn<LocationFindMany>(async () => [locationRow]);
		const locationCount = vi.fn<LocationCount>(async () => 1);
		const database = createFakeDatabaseService({ locationFindMany, locationCount });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({ method: 'GET', url: '/locations' });

			expect(response.statusCode).toBe(401);
			expect(locationFindMany).not.toHaveBeenCalled();
			expect(locationCount).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});
});
