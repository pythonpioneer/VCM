import type { LocationType } from '@vcm/database/client';
import type { FastifyRequest } from 'fastify';
import { readLocationListCache, writeLocationListCache } from './location.cache.ts';
import { findAllLocations, type LocationRecord } from './location.repo.ts';

export interface LocationListItem {
	id: string;
	code: string;
	name: string;
	type: LocationType;
	isActive: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface LocationListResponse {
	locations: LocationListItem[];
	total: number;
}

function toLocationListItem(location: LocationRecord): LocationListItem {
	return {
		id: location.id,
		code: location.code,
		name: location.name,
		type: location.type,
		isActive: location.isActive,
		createdAt: location.createdAt.toISOString(),
		updatedAt: location.updatedAt.toISOString(),
	};
}

export async function listLocationsController(
	request: FastifyRequest,
): Promise<LocationListResponse> {
	const cached = await readLocationListCache(request.server.redis, request.log);
	const result = cached ?? (await findAllLocations(request.server.database));
	if (cached === null) {
		await writeLocationListCache(request.server.redis, result, request.log);
	}
	return {
		locations: result.locations.map(toLocationListItem),
		total: result.total,
	};
}
