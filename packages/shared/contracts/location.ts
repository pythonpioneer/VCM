export const LOCATION_TYPES = [
	'PROCUREMENT_POINT',
	'YARD',
	'WAREHOUSE',
	'WORKSHOP',
	'STORE',
	'CUSTOMER',
] as const;

export type LocationType = (typeof LOCATION_TYPES)[number];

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

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0;
}

function isStringWithinLength(value: unknown, maxLength: number): value is string {
	return typeof value === 'string' && value.length > 0 && value.length <= maxLength;
}

function isNonNegativeInteger(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isLocationType(value: unknown): value is LocationType {
	return typeof value === 'string' && LOCATION_TYPES.some((type) => type === value);
}

// Guard-based parsing avoids bundling a schema builder into the mobile app.
export function parseLocationListItem(value: unknown): LocationListItem | null {
	if (!isRecord(value)) {
		return null;
	}

	const type = value.type;
	if (
		!isNonEmptyString(value.id) ||
		!isStringWithinLength(value.code, 100) ||
		!isStringWithinLength(value.name, 200) ||
		!isLocationType(type) ||
		typeof value.isActive !== 'boolean' ||
		!isNonEmptyString(value.createdAt) ||
		!isNonEmptyString(value.updatedAt)
	) {
		return null;
	}

	return {
		id: value.id,
		code: value.code,
		name: value.name,
		type,
		isActive: value.isActive,
		createdAt: value.createdAt,
		updatedAt: value.updatedAt,
	};
}

export function parseLocationListResponse(value: unknown): LocationListResponse | null {
	if (!isRecord(value) || !Array.isArray(value.locations) || !isNonNegativeInteger(value.total)) {
		return null;
	}

	const locations: LocationListItem[] = [];
	for (const item of value.locations) {
		const location = parseLocationListItem(item);
		if (location === null) {
			return null;
		}
		locations.push(location);
	}

	return { locations, total: value.total };
}
