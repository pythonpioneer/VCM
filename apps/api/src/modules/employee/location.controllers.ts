import type { LocationType } from '@vcm/database/client';
import type { FastifyRequest } from 'fastify';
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
	const result = await findAllLocations(request.server.database);
	return {
		locations: result.locations.map(toLocationListItem),
		total: result.total,
	};
}
