export const VEHICLE_STATUSES = [
	'PROCURED',
	'IN_TRANSIT',
	'IN_INVENTORY',
	'UNDER_REPAIR',
	'SOLD',
] as const;

export type VehicleStatus = (typeof VEHICLE_STATUSES)[number];

export const VEHICLE_SORT_BY_VALUES = ['createdAt', 'vehicleName'] as const;
export type VehicleSortBy = (typeof VEHICLE_SORT_BY_VALUES)[number];

export const SORT_ORDER_VALUES = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDER_VALUES)[number];

export interface VehicleListFilters {
	search?: string;
	locationCode?: string;
	locationName?: string;
	addedBy?: string;
	addedFrom?: string;
	addedTo?: string;
	sortBy?: VehicleSortBy;
	sortOrder?: SortOrder;
}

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

export interface QrCodeResponse {
	/** Opaque entity UUID payload clients render as a QR code. */
	qrCode: string;
}

/** Backward-compatible alias used by vehicle QR callers. */
export type VehicleQrResponse = QrCodeResponse;

/**
 * Parses `{ qrCode }` from the QR endpoints. The payload must be a plain UUID
 * so a malformed response can never be rendered as a scannable QR.
 */
export function parseQrCodeResponse(value: unknown): QrCodeResponse | null {
	if (!isRecord(value) || !isNonEmptyString(value.qrCode) || !UUID_PATTERN.test(value.qrCode)) {
		return null;
	}
	return { qrCode: value.qrCode.toLowerCase() };
}

/** Backward-compatible alias. */
export const parseVehicleQrResponse = parseQrCodeResponse;

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
	PROCURED: 'Procured',
	IN_TRANSIT: 'In transit',
	IN_INVENTORY: 'In inventory',
	UNDER_REPAIR: 'Under repair',
	SOLD: 'Sold',
};

export type VehicleSortOrder = SortOrder;
export type VehicleFilters = VehicleListFilters;

export function normalizeVehicleFilters(filters: VehicleFilters): VehicleFilters {
	const normalized: VehicleFilters = {};
	const search = filters.search?.trim();
	const locationCode = filters.locationCode?.trim();
	const locationName = filters.locationName?.trim();
	const addedBy = filters.addedBy?.trim();
	const addedFrom = filters.addedFrom?.trim();
	const addedTo = filters.addedTo?.trim();

	if (search) normalized.search = search;
	if (locationCode) normalized.locationCode = locationCode;
	if (locationName) normalized.locationName = locationName;
	if (addedBy) normalized.addedBy = addedBy;
	if (addedFrom) normalized.addedFrom = addedFrom;
	if (addedTo) normalized.addedTo = addedTo;
	if (filters.sortBy === 'createdAt' || filters.sortBy === 'vehicleName') {
		normalized.sortBy = filters.sortBy;
	}
	if (filters.sortOrder === 'asc' || filters.sortOrder === 'desc') {
		normalized.sortOrder = filters.sortOrder;
	}

	return normalized;
}

export function buildVehicleQueryString(filters: VehicleFilters): string {
	const normalized = normalizeVehicleFilters(filters);
	const entries: Array<[string, string]> = [];

	if (normalized.search !== undefined) entries.push(['search', normalized.search]);
	if (normalized.locationCode !== undefined)
		entries.push(['locationCode', normalized.locationCode]);
	if (normalized.locationName !== undefined)
		entries.push(['locationName', normalized.locationName]);
	if (normalized.addedBy !== undefined) entries.push(['addedBy', normalized.addedBy]);
	if (normalized.addedFrom !== undefined) entries.push(['addedFrom', normalized.addedFrom]);
	if (normalized.addedTo !== undefined) entries.push(['addedTo', normalized.addedTo]);
	if (normalized.sortBy !== undefined) entries.push(['sortBy', normalized.sortBy]);
	if (normalized.sortOrder !== undefined) entries.push(['sortOrder', normalized.sortOrder]);

	if (entries.length === 0) return '';
	return `?${entries.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

export const VEHICLE_FORM_LIMITS = {
	vehicleCodeMaxLength: 50,
	chassisNumberMaxLength: 100,
	engineNumberMaxLength: 100,
	registrationNumberMaxLength: 50,
	brandMaxLength: 100,
	modelMaxLength: 100,
	variantMaxLength: 100,
	colorMaxLength: 50,
} as const;

export interface CreateVehicleFormValues {
	vehicleCode: string;
	chassisNumber: string;
	engineNumber: string;
	registrationNumber: string;
	brand: string;
	model: string;
	variant: string;
	color: string;
	status: VehicleStatus;
	procurementLocationId: string;
}

export interface CreateVehicleRequest {
	vehicleCode: string;
	chassisNumber: string;
	engineNumber?: string | null;
	registrationNumber?: string | null;
	brand: string;
	model: string;
	variant?: string | null;
	color?: string | null;
	status?: VehicleStatus;
	procurementLocationId: string;
}

export interface CreateVehicleFieldErrors {
	vehicleCode?: string;
	chassisNumber?: string;
	engineNumber?: string;
	registrationNumber?: string;
	brand?: string;
	model?: string;
	variant?: string;
	color?: string;
	status?: string;
	procurementLocationId?: string;
}

export type CreateVehicleValidationResult =
	| { ok: true; data: CreateVehicleRequest }
	| { ok: false; errors: CreateVehicleFieldErrors };

export const EMPTY_CREATE_VEHICLE_FORM: CreateVehicleFormValues = {
	vehicleCode: '',
	chassisNumber: '',
	engineNumber: '',
	registrationNumber: '',
	brand: '',
	model: '',
	variant: '',
	color: '',
	status: 'PROCURED',
	procurementLocationId: '',
};

const VEHICLE_CODE_PATTERN = /^(VEH|veh)-[A-Za-z0-9-]+$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function hasCreateVehicleErrors(errors: CreateVehicleFieldErrors): boolean {
	return Object.values(errors).some((error) => error !== undefined);
}

function normalizeRequired(value: string): string {
	return value.trim();
}

function normalizeOptional(value: string): string | null {
	const trimmed = value.trim();
	return trimmed.length === 0 ? null : trimmed;
}

export function parseCreateVehicleForm(
	values: CreateVehicleFormValues,
): CreateVehicleValidationResult {
	const errors: CreateVehicleFieldErrors = {};
	const vehicleCode = normalizeRequired(values.vehicleCode).toUpperCase();
	const chassisNumber = normalizeRequired(values.chassisNumber).toUpperCase();
	const engineNumber = normalizeOptional(values.engineNumber);
	const registrationNumber = normalizeOptional(values.registrationNumber);
	const brand = normalizeRequired(values.brand);
	const model = normalizeRequired(values.model);
	const variant = normalizeOptional(values.variant);
	const color = normalizeOptional(values.color);
	const procurementLocationId = normalizeRequired(values.procurementLocationId);

	if (
		vehicleCode.length < 3 ||
		vehicleCode.length > VEHICLE_FORM_LIMITS.vehicleCodeMaxLength ||
		!VEHICLE_CODE_PATTERN.test(vehicleCode)
	) {
		errors.vehicleCode = 'Enter a valid vehicle code (e.g. VEH-001).';
	}
	if (
		chassisNumber.length < 3 ||
		chassisNumber.length > VEHICLE_FORM_LIMITS.chassisNumberMaxLength
	) {
		errors.chassisNumber = 'Chassis number is required (3-100 characters).';
	}
	if (
		engineNumber !== null &&
		(engineNumber.length < 3 || engineNumber.length > VEHICLE_FORM_LIMITS.engineNumberMaxLength)
	) {
		errors.engineNumber = 'Engine number must be 3-100 characters.';
	}
	if (
		registrationNumber !== null &&
		(registrationNumber.length < 3 ||
			registrationNumber.length > VEHICLE_FORM_LIMITS.registrationNumberMaxLength)
	) {
		errors.registrationNumber = 'Registration number must be 3-50 characters.';
	}
	if (brand.length === 0 || brand.length > VEHICLE_FORM_LIMITS.brandMaxLength) {
		errors.brand = 'Brand is required.';
	}
	if (model.length === 0 || model.length > VEHICLE_FORM_LIMITS.modelMaxLength) {
		errors.model = 'Model is required.';
	}
	if (variant !== null && variant.length > VEHICLE_FORM_LIMITS.variantMaxLength) {
		errors.variant = 'Variant is too long.';
	}
	if (color !== null && color.length > VEHICLE_FORM_LIMITS.colorMaxLength) {
		errors.color = 'Color is too long.';
	}
	if (!VEHICLE_STATUSES.includes(values.status)) {
		errors.status = 'Select a valid status.';
	}
	if (!UUID_PATTERN.test(procurementLocationId)) {
		errors.procurementLocationId = 'Select a procurement location.';
	}

	if (hasCreateVehicleErrors(errors)) {
		return { ok: false, errors };
	}

	return {
		ok: true,
		data: {
			vehicleCode,
			chassisNumber,
			engineNumber: engineNumber?.toUpperCase() ?? null,
			registrationNumber: registrationNumber?.toUpperCase() ?? null,
			brand,
			model,
			variant,
			color,
			status: values.status,
			procurementLocationId,
		},
	};
}
