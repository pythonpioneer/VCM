export const VEHICLE_STATUSES = [
	'PROCURED',
	'IN_TRANSIT',
	'IN_INVENTORY',
	'UNDER_REPAIR',
	'SOLD',
] as const;

export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export interface VehicleListItem {
	id: string;
	vehicleCode: string;
	chassisNumber: string;
	engineNumber: string | null;
	registrationNumber: string | null;
	brand: string;
	model: string;
	variant: string | null;
	color: string | null;
	status: VehicleStatus;
	procurementLocationId: string;
	procurementLocationName: string;
	registeredById: string;
	registeredByPersonName: string;
	currentLocationId: string | null;
	currentLocationName: string | null;
	currentCustodianId: string | null;
	currentCustodianName: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface VehicleListResponse {
	vehicles: VehicleListItem[];
	total: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0;
}

function isNonNegativeInteger(value: unknown): value is number {
	return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isVehicleStatus(value: unknown): value is VehicleStatus {
	return typeof value === 'string' && VEHICLE_STATUSES.some((status) => status === value);
}

export function parseVehicleListItem(value: unknown): VehicleListItem | null {
	if (!isRecord(value)) {
		return null;
	}

	const status = value.status;
	if (
		!isNonEmptyString(value.id) ||
		!isNonEmptyString(value.vehicleCode) ||
		!isNonEmptyString(value.chassisNumber) ||
		(value.engineNumber !== null && typeof value.engineNumber !== 'string') ||
		(value.registrationNumber !== null && typeof value.registrationNumber !== 'string') ||
		!isNonEmptyString(value.brand) ||
		!isNonEmptyString(value.model) ||
		(value.variant !== null && typeof value.variant !== 'string') ||
		(value.color !== null && typeof value.color !== 'string') ||
		!isVehicleStatus(status) ||
		!isNonEmptyString(value.procurementLocationId) ||
		!isNonEmptyString(value.procurementLocationName) ||
		!isNonEmptyString(value.registeredById) ||
		!isNonEmptyString(value.registeredByPersonName) ||
		(value.currentLocationId !== null && !isNonEmptyString(value.currentLocationId)) ||
		(value.currentLocationName !== null && typeof value.currentLocationName !== 'string') ||
		(value.currentCustodianId !== null && !isNonEmptyString(value.currentCustodianId)) ||
		(value.currentCustodianName !== null && typeof value.currentCustodianName !== 'string') ||
		!isNonEmptyString(value.createdAt) ||
		!isNonEmptyString(value.updatedAt)
	) {
		return null;
	}

	return {
		id: value.id,
		vehicleCode: value.vehicleCode,
		chassisNumber: value.chassisNumber,
		engineNumber: value.engineNumber,
		registrationNumber: value.registrationNumber,
		brand: value.brand,
		model: value.model,
		variant: value.variant,
		color: value.color,
		status,
		procurementLocationId: value.procurementLocationId,
		procurementLocationName: value.procurementLocationName,
		registeredById: value.registeredById,
		registeredByPersonName: value.registeredByPersonName,
		currentLocationId: value.currentLocationId,
		currentLocationName: value.currentLocationName,
		currentCustodianId: value.currentCustodianId,
		currentCustodianName: value.currentCustodianName,
		createdAt: value.createdAt,
		updatedAt: value.updatedAt,
	};
}

export function parseVehicleListResponse(value: unknown): VehicleListResponse | null {
	if (!isRecord(value) || !Array.isArray(value.vehicles) || !isNonNegativeInteger(value.total)) {
		return null;
	}

	const vehicles: VehicleListItem[] = [];
	for (const item of value.vehicles) {
		const vehicle = parseVehicleListItem(item);
		if (vehicle === null) {
			return null;
		}
		vehicles.push(vehicle);
	}

	return { vehicles, total: value.total };
}

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
	PROCURED: 'Procured',
	IN_TRANSIT: 'In transit',
	IN_INVENTORY: 'In inventory',
	UNDER_REPAIR: 'Under repair',
	SOLD: 'Sold',
};
