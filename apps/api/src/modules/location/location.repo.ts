import type { LocationType } from '@vcm/database/client';
import type { DatabaseService } from '#/lib/db/database.ts';

export interface LocationRecord {
	id: string;
	code: string;
	name: string;
	type: LocationType;
	isActive: boolean;
	createdAt: Date;
	updatedAt: Date;
}

export interface LocationStatusRecord {
	id: string;
	type: LocationType;
	isActive: boolean;
}

export interface LocationListResult {
	locations: LocationRecord[];
	total: number;
}

const locationPublicSelect = {
	id: true,
	code: true,
	name: true,
	type: true,
	isActive: true,
	createdAt: true,
	updatedAt: true,
} as const;

export async function findAllLocations(database: DatabaseService): Promise<LocationListResult> {
	const [locations, total] = await Promise.all([
		database.client.location.findMany({
			select: locationPublicSelect,
			orderBy: { code: 'asc' },
		}),
		database.client.location.count(),
	]);

	return { locations, total };
}

export async function findLocationById(
	database: DatabaseService,
	locationId: string,
): Promise<LocationStatusRecord | null> {
	return database.client.location.findUnique({
		where: { id: locationId },
		select: { id: true, type: true, isActive: true },
	});
}
