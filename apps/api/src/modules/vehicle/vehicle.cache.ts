import { createHash } from 'node:crypto';
import { FormatRegistry, type Static } from '@sinclair/typebox';
import { Value } from '@sinclair/typebox/value';
import type { RedisService } from '#/lib/redis/redis.ts';
import type { VehicleAccessScope } from './vehicle.access.ts';
import type { VehicleListFilters, VehicleListResult, VehicleRecord } from './vehicle.repo.ts';
import { vehicleListItemSchema, vehicleListResponseSchema } from './vehicle.schema.ts';

const UUID_FORMAT = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if (!FormatRegistry.Has('uuid')) {
	FormatRegistry.Set('uuid', (value) => UUID_FORMAT.test(value));
}
if (!FormatRegistry.Has('date-time')) {
	FormatRegistry.Set('date-time', (value) => !Number.isNaN(Date.parse(value)));
}

export const VEHICLE_LIST_CACHE_PREFIX = 'vehicles:list:v1:';
export const VEHICLE_LIST_CACHE_TTL_SECONDS = 15 * 60;
const INVALIDATION_BATCH_SIZE = 100;

export interface VehicleCacheLogger {
	warn(context: Record<string, unknown>, message: string): void;
	error(context: Record<string, unknown>, message: string): void;
}

type VehicleWire = Static<typeof vehicleListItemSchema>;

function parseVehicleRecord(value: unknown): VehicleRecord | null {
	if (!Value.Check(vehicleListItemSchema, value)) {
		return null;
	}

	const wire = value as VehicleWire;
	const createdAt = new Date(wire.createdAt);
	const updatedAt = new Date(wire.updatedAt);
	if (Number.isNaN(createdAt.getTime()) || Number.isNaN(updatedAt.getTime())) {
		return null;
	}

	return {
		...wire,
		createdAt,
		updatedAt,
	};
}

function parseVehicleListResult(value: unknown): VehicleListResult | null {
	if (!Value.Check(vehicleListResponseSchema, value)) {
		return null;
	}

	const vehicles: VehicleRecord[] = [];
	for (const vehicle of value.vehicles) {
		const item = parseVehicleRecord(vehicle);
		if (item === null) {
			return null;
		}
		vehicles.push(item);
	}

	return { vehicles, total: value.total };
}

function normalizeScope(scope: VehicleAccessScope): unknown {
	switch (scope.type) {
		case 'ALL':
			return { type: 'ALL' };
		case 'LOCATION':
			return { type: 'LOCATION', locationId: scope.locationId };
		case 'CUSTODY':
			return { type: 'CUSTODY', employeeId: scope.employeeId };
		default: {
			const exhaustive: never = scope;
			throw new Error(`Unsupported vehicle scope: ${exhaustive}`);
		}
	}
}

export function buildVehicleListCacheKey(
	scope: VehicleAccessScope,
	filters: VehicleListFilters,
): string {
	const canonical = JSON.stringify({
		scope: normalizeScope(scope),
		search: filters.search ?? null,
		locationCode: filters.locationCode ?? null,
		locationName: filters.locationName ?? null,
		addedBy: filters.addedBy ?? null,
		addedFrom: filters.addedFrom?.toISOString() ?? null,
		addedTo: filters.addedTo?.toISOString() ?? null,
		sortBy: filters.sortBy,
		sortOrder: filters.sortOrder,
	});
	const digest = createHash('sha256').update(canonical).digest('hex');
	return `${VEHICLE_LIST_CACHE_PREFIX}${digest}`;
}

export async function readVehicleListCache(
	redis: RedisService,
	scope: VehicleAccessScope,
	filters: VehicleListFilters,
	logger: VehicleCacheLogger,
): Promise<VehicleListResult | null> {
	const key = buildVehicleListCacheKey(scope, filters);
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
			logger.warn({ cacheKey: key }, 'Discarding malformed vehicle list cache entry');
			await redis.client.del(key);
			return null;
		}

		const result = parseVehicleListResult(parsed);
		if (result === null) {
			logger.warn({ cacheKey: key }, 'Discarding malformed vehicle list cache entry');
			await redis.client.del(key);
			return null;
		}
		return result;
	} catch (error) {
		logger.warn({ err: error }, 'Vehicle list cache read failed');
		return null;
	}
}

export async function writeVehicleListCache(
	redis: RedisService,
	scope: VehicleAccessScope,
	filters: VehicleListFilters,
	result: VehicleListResult,
	logger: VehicleCacheLogger,
): Promise<void> {
	const key = buildVehicleListCacheKey(scope, filters);
	try {
		await redis.ensureConnected({ block: false });
		await redis.client.set(key, JSON.stringify(result), {
			expiration: { type: 'EX', value: VEHICLE_LIST_CACHE_TTL_SECONDS },
		});
	} catch (error) {
		logger.warn({ err: error }, 'Vehicle list cache write failed');
	}
}

export async function invalidateVehicleListCache(
	redis: RedisService,
	logger: VehicleCacheLogger,
): Promise<void> {
	try {
		await redis.ensureConnected({ block: false });
		let batch: string[] = [];
		for await (const keys of redis.client.scanIterator({
			MATCH: `${VEHICLE_LIST_CACHE_PREFIX}*`,
			COUNT: INVALIDATION_BATCH_SIZE,
		})) {
			for (const key of keys) {
				if (!key.startsWith(VEHICLE_LIST_CACHE_PREFIX)) {
					continue;
				}
				batch.push(key);
				if (batch.length >= INVALIDATION_BATCH_SIZE) {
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
		logger.error({ err: error }, 'Vehicle list cache invalidation failed');
	}
}
