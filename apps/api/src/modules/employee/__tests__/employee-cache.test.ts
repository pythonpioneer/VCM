import { EmployeeRole } from '@vcm/database/client';
import { describe, expect, it, vi } from 'vitest';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';
import {
	buildEmployeeListCacheKey,
	buildEmployeeMeCacheKey,
	EMPLOYEE_LIST_CACHE_PREFIX,
	EMPLOYEE_LIST_CACHE_TTL_SECONDS,
	EMPLOYEE_ME_CACHE_PREFIX,
	EMPLOYEE_ME_CACHE_TTL_SECONDS,
	invalidateEmployeeListCache,
	readEmployeeListCache,
	readEmployeeMeCache,
	writeEmployeeListCache,
	writeEmployeeMeCache,
} from '../employee.cache.ts';
import type { EmployeeListResult, EmployeeRecord } from '../employee.repo.ts';

const employee: EmployeeRecord = {
	id: '11111111-1111-4111-8111-111111111111',
	employeeCode: 'ADM-001',
	name: 'Rajesh Menon',
	email: 'admin@vcm.test',
	phone: null,
	role: EmployeeRole.ADMIN,
	locationId: null,
	locationName: null,
	isActive: true,
	createdAt: new Date('2026-12-25T00:00:00.000Z'),
	updatedAt: new Date('2026-12-25T00:05:00.000Z'),
};

const listResult: EmployeeListResult = { employees: [employee], total: 1 };

function createLogger() {
	return {
		warn: vi.fn(),
		error: vi.fn(),
	};
}

describe('employee list cache', () => {
	it('builds stable, filter-specific hashed keys in the employee cache namespace', () => {
		const base = buildEmployeeListCacheKey({ search: 'Rajesh' });
		const repeated = buildEmployeeListCacheKey({ search: 'Rajesh' });
		const differentSearch = buildEmployeeListCacheKey({ search: 'Menon' });
		const locationFiltered = buildEmployeeListCacheKey({
			search: 'Rajesh',
			locationCode: 'WH-GGN',
		});

		expect(base).toBe(repeated);
		expect(base).not.toBe(differentSearch);
		expect(base).not.toBe(locationFiltered);
		expect(base.startsWith(EMPLOYEE_LIST_CACHE_PREFIX)).toBe(true);
		expect(base).toHaveLength(EMPLOYEE_LIST_CACHE_PREFIX.length + 64);
	});

	it('writes serialized employees with a 15-minute TTL and reads dates back', async () => {
		const redis = createFakeRedisService();
		const logger = createLogger();

		await writeEmployeeListCache(redis, { search: 'Rajesh' }, listResult, logger);
		const cached = await readEmployeeListCache(redis, { search: 'Rajesh' }, logger);

		expect(EMPLOYEE_LIST_CACHE_TTL_SECONDS).toBe(900);
		expect(redis.setCalls).toHaveLength(1);
		expect(redis.setCalls[0]?.options).toEqual({
			expiration: { type: 'EX', value: 900 },
		});
		expect(cached).toEqual(listResult);
		expect(cached?.employees[0]?.createdAt).toBeInstanceOf(Date);
		expect(cached?.employees[0]?.updatedAt).toBeInstanceOf(Date);
		expect(logger.warn).not.toHaveBeenCalled();
	});

	it('returns null on a cache miss', async () => {
		const redis = createFakeRedisService();
		const logger = createLogger();

		await expect(
			readEmployeeListCache(redis, { search: 'missing' }, logger),
		).resolves.toBeNull();
		expect(redis.getCalls).toHaveLength(1);
		expect(logger.warn).not.toHaveBeenCalled();
	});

	it('discards invalid JSON cache entries and deletes the key', async () => {
		const redis = createFakeRedisService();
		const logger = createLogger();
		const key = buildEmployeeListCacheKey({});
		redis.store.set(key, 'not-json');

		await expect(readEmployeeListCache(redis, {}, logger)).resolves.toBeNull();

		expect(redis.store.has(key)).toBe(false);
		expect(redis.deletedKeys).toEqual([key]);
		expect(logger.warn).toHaveBeenCalledWith(
			{ cacheKey: key },
			'Discarding malformed employee list cache entry',
		);
	});

	it('discards structurally invalid cache entries and deletes the key', async () => {
		const redis = createFakeRedisService();
		const logger = createLogger();
		const key = buildEmployeeListCacheKey({});
		redis.store.set(key, JSON.stringify({ employees: [{ id: 123 }], total: 1 }));

		await expect(readEmployeeListCache(redis, {}, logger)).resolves.toBeNull();

		expect(redis.store.has(key)).toBe(false);
		expect(redis.deletedKeys).toEqual([key]);
		expect(logger.warn).toHaveBeenCalledWith(
			{ cacheKey: key },
			'Discarding malformed employee list cache entry',
		);
	});

	it('falls back to a cache miss when reading from redis fails', async () => {
		const redis = createFakeRedisService({ getError: new Error('redis unavailable') });
		const logger = createLogger();

		await expect(readEmployeeListCache(redis, {}, logger)).resolves.toBeNull();
		expect(logger.warn).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Employee list cache read failed',
		);
	});

	it('falls back to a cache miss when redis cannot connect', async () => {
		const redis = createFakeRedisService({
			ensureConnectedError: new Error('connection refused'),
		});
		const logger = createLogger();

		await expect(readEmployeeListCache(redis, {}, logger)).resolves.toBeNull();
		expect(logger.warn).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Employee list cache read failed',
		);
	});

	it('logs and ignores cache write failures', async () => {
		const redis = createFakeRedisService({ setError: new Error('readonly replica') });
		const logger = createLogger();

		await expect(
			writeEmployeeListCache(redis, {}, listResult, logger),
		).resolves.toBeUndefined();
		expect(logger.warn).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Employee list cache write failed',
		);
	});

	it('deletes only employee list keys in bounded batches', async () => {
		const redis = createFakeRedisService();
		const logger = createLogger();
		for (let index = 0; index < 150; index += 1) {
			redis.store.set(`${EMPLOYEE_LIST_CACHE_PREFIX}${index}`, '{}');
		}
		redis.store.set('other:key', 'keep');

		await invalidateEmployeeListCache(redis, logger);

		expect(redis.store.size).toBe(1);
		expect(redis.store.has('other:key')).toBe(true);
		expect(redis.deletedKeys).toHaveLength(150);
		expect(redis.delCalls).toHaveLength(2);
		expect(redis.delCalls.every((batch) => Array.isArray(batch) && batch.length <= 100)).toBe(
			true,
		);
		expect(logger.error).not.toHaveBeenCalled();
	});

	it('logs and ignores invalidation failures', async () => {
		const redis = createFakeRedisService({ scanError: new Error('scan unavailable') });
		const logger = createLogger();

		await expect(invalidateEmployeeListCache(redis, logger)).resolves.toBeUndefined();
		expect(logger.error).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Employee list cache invalidation failed',
		);
	});

	it('logs and ignores invalidation delete failures', async () => {
		const redis = createFakeRedisService({ delError: new Error('del unavailable') });
		redis.store.set(`${EMPLOYEE_LIST_CACHE_PREFIX}key`, '{}');
		const logger = createLogger();

		await expect(invalidateEmployeeListCache(redis, logger)).resolves.toBeUndefined();
		expect(logger.error).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Employee list cache invalidation failed',
		);
	});
});

describe('current employee cache', () => {
	it('builds a per-employee cache key', () => {
		expect(buildEmployeeMeCacheKey(employee.id)).toBe(
			`${EMPLOYEE_ME_CACHE_PREFIX}${employee.id}`,
		);
	});

	it('writes and reads the employee profile with a 6-hour TTL', async () => {
		const redis = createFakeRedisService();
		const logger = createLogger();

		await writeEmployeeMeCache(redis, employee, logger);
		const cached = await readEmployeeMeCache(redis, employee.id, logger);

		expect(EMPLOYEE_ME_CACHE_TTL_SECONDS).toBe(21_600);
		expect(redis.setCalls[0]?.options).toEqual({
			expiration: { type: 'EX', value: 21_600 },
		});
		expect(cached).toEqual(employee);
		expect(cached?.createdAt).toBeInstanceOf(Date);
	});

	it('returns null and discards a malformed employee profile entry', async () => {
		const redis = createFakeRedisService();
		const logger = createLogger();
		const key = buildEmployeeMeCacheKey(employee.id);
		redis.store.set(key, 'not-json');

		await expect(readEmployeeMeCache(redis, employee.id, logger)).resolves.toBeNull();
		expect(redis.store.has(key)).toBe(false);
	});

	it('falls back to a miss when redis profile read fails', async () => {
		const redis = createFakeRedisService({ getError: new Error('redis unavailable') });
		const logger = createLogger();

		await expect(readEmployeeMeCache(redis, employee.id, logger)).resolves.toBeNull();
		expect(logger.warn).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Employee cache read failed',
		);
	});
});
