import { LocationType } from '@vcm/database/client';
import type { RedisService } from '#/lib/redis/redis.ts';
import type { LocationListResult, LocationRecord } from './location.repo.ts';

export const LOCATION_LIST_CACHE_KEY = 'locations:list:v1';
export const LOCATION_LIST_CACHE_TTL_SECONDS = 6 * 60 * 60;

export interface LocationCacheLogger {
	warn(context: Record<string, unknown>, message: string): void;
}

const LOCATION_TYPE_VALUES = new Set<string>(Object.values(LocationType));

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDate(value: unknown): Date | null {
	if (typeof value !== 'string') {
		return null;
	}
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

function parseLocationRecord(value: unknown): LocationRecord | null {
	if (!isRecord(value)) {
		return null;
	}
	const createdAt = parseDate(value.createdAt);
	const updatedAt = parseDate(value.updatedAt);
	const { id, code, name, type, isActive } = value;
	if (
		typeof id !== 'string' ||
		typeof code !== 'string' ||
		typeof name !== 'string' ||
		typeof type !== 'string' ||
		!LOCATION_TYPE_VALUES.has(type) ||
		typeof isActive !== 'boolean' ||
		createdAt === null ||
		updatedAt === null
	) {
		return null;
	}
	return { id, code, name, type: type as LocationType, isActive, createdAt, updatedAt };
}

function parseLocationListResult(value: unknown): LocationListResult | null {
	if (!isRecord(value) || !Array.isArray(value.locations) || typeof value.total !== 'number') {
		return null;
	}
	if (!Number.isInteger(value.total) || value.total < 0) {
		return null;
	}
	const locations: LocationRecord[] = [];
	for (const item of value.locations) {
		const parsed = parseLocationRecord(item);
		if (parsed === null) {
			return null;
		}
		locations.push(parsed);
	}
	return { locations, total: value.total };
}

export async function readLocationListCache(
	redis: RedisService,
	logger: LocationCacheLogger,
): Promise<LocationListResult | null> {
	try {
		await redis.ensureConnected({ block: false });
		const cached = await redis.client.get(LOCATION_LIST_CACHE_KEY);
		if (cached === null) {
			return null;
		}

		let parsed: unknown;
		try {
			parsed = JSON.parse(cached);
		} catch {
			logger.warn(
				{ cacheKey: LOCATION_LIST_CACHE_KEY },
				'Discarding malformed location list cache entry',
			);
			await redis.client.del(LOCATION_LIST_CACHE_KEY);
			return null;
		}

		const result = parseLocationListResult(parsed);
		if (result === null) {
			logger.warn(
				{ cacheKey: LOCATION_LIST_CACHE_KEY },
				'Discarding malformed location list cache entry',
			);
			await redis.client.del(LOCATION_LIST_CACHE_KEY);
			return null;
		}
		return result;
	} catch (error) {
		logger.warn({ err: error }, 'Location list cache read failed');
		return null;
	}
}

export async function writeLocationListCache(
	redis: RedisService,
	result: LocationListResult,
	logger: LocationCacheLogger,
): Promise<void> {
	try {
		await redis.ensureConnected({ block: false });
		await redis.client.set(LOCATION_LIST_CACHE_KEY, JSON.stringify(result), {
			expiration: { type: 'EX', value: LOCATION_LIST_CACHE_TTL_SECONDS },
		});
	} catch (error) {
		logger.warn({ err: error }, 'Location list cache write failed');
	}
}
