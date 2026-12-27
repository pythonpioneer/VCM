import { createHash } from 'node:crypto';
import { EmployeeRole } from '@vcm/database/client';
import type { RedisService } from '#/lib/redis/redis.ts';
import type { EmployeeListFilters, EmployeeListResult, EmployeeRecord } from './employee.repo.ts';

export const EMPLOYEE_LIST_CACHE_PREFIX = 'employees:list:v2:';
export const EMPLOYEE_LIST_CACHE_TTL_SECONDS = 15 * 60;
export const EMPLOYEE_ME_CACHE_PREFIX = 'employees:me:v2:';
export const EMPLOYEE_ME_CACHE_TTL_SECONDS = 6 * 60 * 60;
const INVALIDATION_BATCH_SIZE = 100;
const EMPLOYEE_ROLE_VALUES = new Set<string>(Object.values(EmployeeRole));

export interface EmployeeCacheLogger {
	warn(context: Record<string, unknown>, message: string): void;
	error(context: Record<string, unknown>, message: string): void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isEmployeeRole(value: string): value is EmployeeRole {
	return EMPLOYEE_ROLE_VALUES.has(value);
}

function parseDate(value: unknown): Date | null {
	if (typeof value !== 'string') {
		return null;
	}
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

// Cache entries are internal JSON, but validate them before returning so a
// corrupted or manually edited value falls back to Postgres instead of leaking
// into API responses.
function parseEmployeeRecord(value: unknown): EmployeeRecord | null {
	if (!isRecord(value)) {
		return null;
	}

	const { id, employeeCode, name, email, phone, role, locationId, locationName, isActive } =
		value;
	const createdAt = parseDate(value.createdAt);
	const updatedAt = parseDate(value.updatedAt);

	if (
		typeof id !== 'string' ||
		typeof employeeCode !== 'string' ||
		typeof name !== 'string' ||
		typeof email !== 'string' ||
		(phone !== null && typeof phone !== 'string') ||
		typeof role !== 'string' ||
		!isEmployeeRole(role) ||
		(locationId !== null && typeof locationId !== 'string') ||
		(locationName !== null && typeof locationName !== 'string') ||
		typeof isActive !== 'boolean' ||
		createdAt === null ||
		updatedAt === null
	) {
		return null;
	}

	return {
		id,
		employeeCode,
		name,
		email,
		phone,
		role,
		locationId,
		locationName,
		isActive,
		createdAt,
		updatedAt,
	};
}

function parseEmployeeListResult(value: unknown): EmployeeListResult | null {
	if (!isRecord(value)) {
		return null;
	}

	const { employees, total } = value;
	if (
		!Array.isArray(employees) ||
		typeof total !== 'number' ||
		!Number.isInteger(total) ||
		total < 0
	) {
		return null;
	}

	const parsedEmployees: EmployeeRecord[] = [];
	for (const employee of employees) {
		const parsed = parseEmployeeRecord(employee);
		if (parsed === null) {
			return null;
		}
		parsedEmployees.push(parsed);
	}

	return { employees: parsedEmployees, total };
}

/**
 * Builds a fixed-length cache key from the normalized filter tuple. Hashing
 * avoids raw search input in Redis key names and prevents delimiter collisions.
 */
export function buildEmployeeListCacheKey(filters: EmployeeListFilters): string {
	const canonical = JSON.stringify([
		filters.search ?? null,
		filters.locationCode ?? null,
		filters.locationName ?? null,
	]);
	const digest = createHash('sha256').update(canonical).digest('hex');
	return `${EMPLOYEE_LIST_CACHE_PREFIX}${digest}`;
}

export function buildEmployeeMeCacheKey(employeeId: string): string {
	return `${EMPLOYEE_ME_CACHE_PREFIX}${employeeId}`;
}

export async function readEmployeeListCache(
	redis: RedisService,
	filters: EmployeeListFilters,
	logger: EmployeeCacheLogger,
): Promise<EmployeeListResult | null> {
	const key = buildEmployeeListCacheKey(filters);

	try {
		await redis.ensureConnected({ block: false });
		const cached = await redis.client.get(key);
		if (cached === null) {
			return null;
		}

		let parsed: unknown;
		try {
			parsed = JSON.parse(cached);
		} catch {
			logger.warn({ cacheKey: key }, 'Discarding malformed employee list cache entry');
			await redis.client.del(key);
			return null;
		}

		const result = parseEmployeeListResult(parsed);
		if (result === null) {
			logger.warn({ cacheKey: key }, 'Discarding malformed employee list cache entry');
			await redis.client.del(key);
			return null;
		}

		return result;
	} catch (error) {
		// Cache failures must never turn a readable employee list into an error.
		logger.warn({ err: error }, 'Employee list cache read failed');
		return null;
	}
}

export async function writeEmployeeListCache(
	redis: RedisService,
	filters: EmployeeListFilters,
	result: EmployeeListResult,
	logger: EmployeeCacheLogger,
): Promise<void> {
	const key = buildEmployeeListCacheKey(filters);

	try {
		await redis.ensureConnected({ block: false });
		await redis.client.set(key, JSON.stringify(result), {
			expiration: { type: 'EX', value: EMPLOYEE_LIST_CACHE_TTL_SECONDS },
		});
	} catch (error) {
		// A cache write failure is non-fatal because the response is already
		// available from the database.
		logger.warn({ err: error }, 'Employee list cache write failed');
	}
}

export async function readEmployeeMeCache(
	redis: RedisService,
	employeeId: string,
	logger: EmployeeCacheLogger,
): Promise<EmployeeRecord | null> {
	const key = buildEmployeeMeCacheKey(employeeId);

	try {
		await redis.ensureConnected({ block: false });
		const cached = await redis.client.get(key);
		if (cached === null) {
			return null;
		}

		let parsed: unknown;
		try {
			parsed = JSON.parse(cached);
		} catch {
			logger.warn({ cacheKey: key }, 'Discarding malformed employee cache entry');
			await redis.client.del(key);
			return null;
		}

		const result = parseEmployeeRecord(parsed);
		if (result === null || result.id !== employeeId) {
			logger.warn({ cacheKey: key }, 'Discarding malformed employee cache entry');
			await redis.client.del(key);
			return null;
		}

		return result;
	} catch (error) {
		// Cache failures must never block an authenticated employee from loading
		// their own profile when the database is available.
		logger.warn({ err: error }, 'Employee cache read failed');
		return null;
	}
}

export async function writeEmployeeMeCache(
	redis: RedisService,
	employee: EmployeeRecord,
	logger: EmployeeCacheLogger,
): Promise<void> {
	const key = buildEmployeeMeCacheKey(employee.id);

	try {
		await redis.ensureConnected({ block: false });
		await redis.client.set(key, JSON.stringify(employee), {
			expiration: { type: 'EX', value: EMPLOYEE_ME_CACHE_TTL_SECONDS },
		});
	} catch (error) {
		// The profile response is already available from the database.
		logger.warn({ err: error }, 'Employee cache write failed');
	}
}

export async function invalidateEmployeeListCache(
	redis: RedisService,
	logger: EmployeeCacheLogger,
): Promise<void> {
	try {
		await redis.ensureConnected({ block: false });

		let batch: string[] = [];
		// SCAN avoids blocking Redis the way a KEYS sweep would on large caches.
		for await (const keys of redis.client.scanIterator({
			MATCH: `${EMPLOYEE_LIST_CACHE_PREFIX}*`,
			COUNT: INVALIDATION_BATCH_SIZE,
		})) {
			for (const key of keys) {
				if (!key.startsWith(EMPLOYEE_LIST_CACHE_PREFIX)) {
					continue;
				}
				batch.push(key);
				if (batch.length >= INVALIDATION_BATCH_SIZE) {
					// Sequential batches bound memory and avoid a huge single DEL command.
					// biome-ignore lint/performance/noAwaitInLoops: sequential batched deletes are intentional.
					await redis.client.del(batch);
					batch = [];
				}
			}
		}

		if (batch.length > 0) {
			await redis.client.del(batch);
		}
	} catch (error) {
		// Invalidation is best-effort once the database write has committed; a
		// failure is logged and stale entries expire within the TTL.
		logger.error({ err: error }, 'Employee list cache invalidation failed');
	}
}
