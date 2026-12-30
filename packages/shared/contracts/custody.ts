import type { LocationListItem, LocationType } from './location.ts';
import type { EmployeeRole } from './roles.ts';
import {
	normalizeRegistrationNumber,
	REGISTRATION_NUMBER_MAX_LENGTH,
	REGISTRATION_NUMBER_MIN_LENGTH,
	type VehicleListItem,
} from './vehicle.ts';

// Custody enums mirror the Prisma enums used by the API. They are declared
// locally (instead of imported from the database client) so the shared
// contracts stay free of server-only code for the mobile bundle.
export const HANDOVER_MEDIUMS = ['RUNNER', 'LOGISTIC_SERVICE'] as const;
export type HandoverMedium = (typeof HANDOVER_MEDIUMS)[number];

export const HANDOVER_STATUSES = [
	'PENDING',
	'ACCEPTED',
	'REJECTED',
	'CANCELLED',
	'EXPIRED',
] as const;
export type HandoverStatus = (typeof HANDOVER_STATUSES)[number];

export const CUSTODY_TYPES = ['LOCATION', 'EMPLOYEE'] as const;
export type CustodyType = (typeof CUSTODY_TYPES)[number];

export const HANDOVER_MEDIUM_LABELS: Record<HandoverMedium, string> = {
	RUNNER: 'Runner',
	LOGISTIC_SERVICE: 'Logistic service',
};

export const HANDOVER_STATUS_LABELS: Record<HandoverStatus, string> = {
	PENDING: 'Pending',
	ACCEPTED: 'Accepted',
	REJECTED: 'Rejected',
	CANCELLED: 'Cancelled',
	EXPIRED: 'Expired',
};

// Runner handovers expire after ten minutes; logistic handovers never expire.
export const HANDOVER_TTL_SECONDS = 600;
export const HANDOVER_REMARKS_MAX_LENGTH = 500;
export const LOGISTIC_SERVICE_VEHICLE_NUMBER_MIN_LENGTH = 1;
export const LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH = 64;

// Customer locations are handled by the sales workflow, never custody dispatch.
export const ELIGIBLE_DESTINATION_LOCATION_TYPES: readonly LocationType[] = [
	'PROCUREMENT_POINT',
	'YARD',
	'WAREHOUSE',
	'WORKSHOP',
	'STORE',
];

export interface Handover {
	id: string;
	vehicleId: string;
	status: HandoverStatus;
	medium: HandoverMedium;
	logisticServiceVehicleNumber: string | null;
	fromType: CustodyType;
	fromLocationId: string | null;
	fromEmployeeId: string | null;
	toType: CustodyType;
	toLocationId: string | null;
	toEmployeeId: string | null;
	targetLocationId: string | null;
	initiatedById: string;
	respondedById: string | null;
	remarks: string | null;
	expiresAt: string | null;
	createdAt: string;
	respondedAt: string | null;
}

interface CreateHandoverBaseRequest {
	destinationLocationId: string;
	medium?: HandoverMedium;
	runnerId?: string;
	logisticServiceVehicleNumber?: string;
	remarks?: string;
}

// Dispatch identifies the vehicle by either its QR UUID or its RC number.
// The union prevents callers from accidentally sending both identifiers.
export type CreateHandoverRequest = CreateHandoverBaseRequest &
	(
		| { vehicleId: string; registrationNumber?: never }
		| { registrationNumber: string; vehicleId?: never }
	);

export interface AcceptHandoverRequest {
	vehicleId: string;
}

export interface DropoffHandoverRequest {
	locationId: string;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidString(value: unknown): value is string {
	return typeof value === 'string' && UUID_PATTERN.test(value);
}

/**
 * Normalizes a scanned or pasted QR payload. Payloads are plain entity UUIDs,
 * so anything that is not exactly one UUID after trimming is rejected.
 */
export function normalizeScannedId(raw: string | null | undefined): string | null {
	if (typeof raw !== 'string') {
		return null;
	}
	const trimmed = raw.trim();
	return UUID_PATTERN.test(trimmed) ? trimmed.toLowerCase() : null;
}

export function getScannedIdError(entityLabel: string): string {
	return `Scan or enter a valid ${entityLabel} QR ID.`;
}

export type DispatchVehicleIdentifier =
	| { kind: 'vehicleId'; value: string }
	| { kind: 'registrationNumber'; value: string };

/**
 * Resolves manual dispatch entry to a QR vehicle UUID or an alphanumeric RC
 * number. UUIDs contain hyphens, so the two identifier formats never overlap.
 */
export function parseDispatchVehicleIdentifier(
	raw: string | null | undefined,
): DispatchVehicleIdentifier | null {
	if (typeof raw !== 'string') {
		return null;
	}
	const vehicleId = normalizeScannedId(raw);
	if (vehicleId !== null) {
		return { kind: 'vehicleId', value: vehicleId };
	}
	const registrationNumber = normalizeRegistrationNumber(raw);
	if (registrationNumber !== null) {
		return { kind: 'registrationNumber', value: registrationNumber };
	}
	return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
	return isUuidString(value);
}

function isNullableUuid(value: unknown): value is string | null {
	return value === null || isUuidString(value);
}

function isTimestamp(value: unknown): value is string {
	return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value));
}

function isNullableTimestamp(value: unknown): value is string | null {
	return value === null || isTimestamp(value);
}

function isHandoverMedium(value: unknown): value is HandoverMedium {
	return typeof value === 'string' && HANDOVER_MEDIUMS.some((medium) => medium === value);
}

function isHandoverStatus(value: unknown): value is HandoverStatus {
	return typeof value === 'string' && HANDOVER_STATUSES.some((status) => status === value);
}

function isCustodyType(value: unknown): value is CustodyType {
	return typeof value === 'string' && CUSTODY_TYPES.some((type) => type === value);
}

function isLogisticVehicleNumber(value: unknown): value is string | null {
	return (
		value === null ||
		(typeof value === 'string' &&
			value.length >= LOGISTIC_SERVICE_VEHICLE_NUMBER_MIN_LENGTH &&
			value.length <= LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH)
	);
}

function isRemarks(value: unknown): value is string | null {
	return (
		value === null || (typeof value === 'string' && value.length <= HANDOVER_REMARKS_MAX_LENGTH)
	);
}

/**
 * Guard-based parsing keeps the mobile bundle free of schema libraries.
 * Malformed payloads are rejected so a broken response can never be
 * presented as a successful custody change.
 */
export function parseHandover(value: unknown): Handover | null {
	if (!isRecord(value)) {
		return null;
	}

	const status = value.status;
	const medium = value.medium;
	const fromType = value.fromType;
	const toType = value.toType;
	if (
		!isUuid(value.id) ||
		!isUuid(value.vehicleId) ||
		!isHandoverStatus(status) ||
		!isHandoverMedium(medium) ||
		!isLogisticVehicleNumber(value.logisticServiceVehicleNumber) ||
		!isCustodyType(fromType) ||
		!isNullableUuid(value.fromLocationId) ||
		!isNullableUuid(value.fromEmployeeId) ||
		!isCustodyType(toType) ||
		!isNullableUuid(value.toLocationId) ||
		!isNullableUuid(value.toEmployeeId) ||
		!isNullableUuid(value.targetLocationId) ||
		!isUuid(value.initiatedById) ||
		!isNullableUuid(value.respondedById) ||
		!isRemarks(value.remarks) ||
		!isNullableTimestamp(value.expiresAt) ||
		!isTimestamp(value.createdAt) ||
		!isNullableTimestamp(value.respondedAt)
	) {
		return null;
	}

	return {
		id: value.id,
		vehicleId: value.vehicleId,
		status,
		medium,
		logisticServiceVehicleNumber: value.logisticServiceVehicleNumber,
		fromType,
		fromLocationId: value.fromLocationId,
		fromEmployeeId: value.fromEmployeeId,
		toType,
		toLocationId: value.toLocationId,
		toEmployeeId: value.toEmployeeId,
		targetLocationId: value.targetLocationId,
		initiatedById: value.initiatedById,
		respondedById: value.respondedById,
		remarks: value.remarks,
		expiresAt: value.expiresAt,
		createdAt: value.createdAt,
		respondedAt: value.respondedAt,
	};
}

/** Parses the `{ success: true, data: Handover }` custody envelope. */
export function parseHandoverResponse(value: unknown): Handover | null {
	if (!isRecord(value) || value.success !== true || !('data' in value)) {
		return null;
	}
	return parseHandover(value.data);
}

// --- Role access helpers ---------------------------------------------------
// These mirror the backend custody permissions for UX gating only. The API
// re-validates every request; hiding a control is never treated as security.

export function canAccessCustody(role: EmployeeRole): boolean {
	return (
		role === 'ADMIN' ||
		role === 'OPERATIONS_MANAGER' ||
		role === 'WAREHOUSE_EMPLOYEE' ||
		role === 'WORKSHOP_EMPLOYEE' ||
		role === 'SHOWROOM_EMPLOYEE' ||
		role === 'RUNNER'
	);
}

export function canDispatchCustody(role: EmployeeRole): boolean {
	return (
		role === 'ADMIN' ||
		role === 'OPERATIONS_MANAGER' ||
		role === 'WAREHOUSE_EMPLOYEE' ||
		role === 'WORKSHOP_EMPLOYEE' ||
		role === 'SHOWROOM_EMPLOYEE'
	);
}

export function canReceiveCustody(role: EmployeeRole): boolean {
	return (
		role === 'ADMIN' ||
		role === 'OPERATIONS_MANAGER' ||
		role === 'WAREHOUSE_EMPLOYEE' ||
		role === 'WORKSHOP_EMPLOYEE' ||
		role === 'SHOWROOM_EMPLOYEE'
	);
}

export function canPickupVehicle(role: EmployeeRole): boolean {
	return role === 'RUNNER';
}

export function canDropoffVehicle(role: EmployeeRole): boolean {
	return role === 'RUNNER';
}

export function isEligibleDestinationLocation(
	location: Pick<LocationListItem, 'type' | 'isActive'>,
): boolean {
	return location.isActive && ELIGIBLE_DESTINATION_LOCATION_TYPES.includes(location.type);
}

export function getEligibleDestinations(
	locations: LocationListItem[],
	excludeLocationId?: string | null,
): LocationListItem[] {
	return locations.filter(
		(location) => isEligibleDestinationLocation(location) && location.id !== excludeLocationId,
	);
}

type DispatchVehicleFields = Pick<
	VehicleListItem,
	'status' | 'currentLocationId' | 'currentCustodianId'
>;

/**
 * A vehicle can only be dispatched while it sits at a location (no employee
 * custodian) and is not sold. Location employees additionally only see
 * vehicles from their own assigned location in the picker.
 */
export function isDispatchEligibleVehicle(
	vehicle: DispatchVehicleFields,
	employee?: Pick<EmployeeRoleCarrier, 'role' | 'locationId'> | null,
): boolean {
	if (vehicle.status === 'SOLD') {
		return false;
	}
	if (vehicle.currentLocationId === null || vehicle.currentCustodianId !== null) {
		return false;
	}
	if (employee === null || employee === undefined) {
		return true;
	}
	if (employee.role === 'ADMIN' || employee.role === 'OPERATIONS_MANAGER') {
		return true;
	}
	return employee.locationId !== null && employee.locationId === vehicle.currentLocationId;
}

interface EmployeeRoleCarrier {
	role: EmployeeRole;
	locationId: string | null;
}

/** Finds the single vehicle handed to a runner in a scoped vehicle list. */
export function findHeldVehicle(
	vehicles: VehicleListItem[],
	employeeId: string,
): VehicleListItem | null {
	return vehicles.find((vehicle) => vehicle.currentCustodianId === employeeId) ?? null;
}

// --- Request builders ------------------------------------------------------

export interface DispatchFormValues {
	vehicleIdentifier: string;
	destinationLocationId: string;
	medium: HandoverMedium;
	runnerId: string;
	logisticServiceVehicleNumber: string;
	remarks: string;
}

export interface DispatchFieldErrors {
	vehicleIdentifier?: string;
	destinationLocationId?: string;
	medium?: string;
	runnerId?: string;
	logisticServiceVehicleNumber?: string;
	remarks?: string;
}

export type BuildCreateHandoverResult =
	| { ok: true; data: CreateHandoverRequest }
	| { ok: false; errors: DispatchFieldErrors };

export function hasDispatchErrors(errors: DispatchFieldErrors): boolean {
	return Object.values(errors).some((error) => error !== undefined);
}

/**
 * Builds the dispatch payload with client-side validation matching the API.
 * Only the fields for the selected medium are sent and blank optional values
 * are omitted, so the backend never receives stale transport data.
 */
export function buildCreateHandoverRequest(
	values: DispatchFormValues,
	options?: { sourceLocationId?: string | null },
): BuildCreateHandoverResult {
	const errors: DispatchFieldErrors = {};
	const trimmedVehicleIdentifier = values.vehicleIdentifier.trim();
	const vehicleIdentifier = parseDispatchVehicleIdentifier(trimmedVehicleIdentifier);
	const destinationLocationId = normalizeScannedId(values.destinationLocationId);
	const remarks = values.remarks.trim();
	const logisticServiceVehicleNumber = values.logisticServiceVehicleNumber.trim();

	if (vehicleIdentifier === null) {
		errors.vehicleIdentifier =
			trimmedVehicleIdentifier.length === 0
				? 'Scan the vehicle QR or enter its UUID or RC number.'
				: `Enter a valid vehicle UUID or RC number (${REGISTRATION_NUMBER_MIN_LENGTH}-${REGISTRATION_NUMBER_MAX_LENGTH} letters and digits only).`;
	}
	if (destinationLocationId === null) {
		errors.destinationLocationId = 'Select a destination location.';
	} else if (
		options?.sourceLocationId != null &&
		destinationLocationId === options.sourceLocationId.toLowerCase()
	) {
		errors.destinationLocationId = 'Vehicle is already at this destination.';
	}

	let runnerId: string | undefined;
	if (values.medium === 'RUNNER') {
		runnerId = normalizeScannedId(values.runnerId) ?? undefined;
		if (runnerId === undefined) {
			errors.runnerId = getScannedIdError('runner');
		}
	} else if (values.medium === 'LOGISTIC_SERVICE') {
		if (
			logisticServiceVehicleNumber.length < LOGISTIC_SERVICE_VEHICLE_NUMBER_MIN_LENGTH ||
			logisticServiceVehicleNumber.length > LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH
		) {
			errors.logisticServiceVehicleNumber = `Enter the logistic service vehicle number (${LOGISTIC_SERVICE_VEHICLE_NUMBER_MIN_LENGTH}-${LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH} characters).`;
		}
	} else {
		errors.medium = 'Select a transport medium.';
	}

	if (remarks.length > HANDOVER_REMARKS_MAX_LENGTH) {
		errors.remarks = `Remarks must be at most ${HANDOVER_REMARKS_MAX_LENGTH} characters.`;
	}

	if (hasDispatchErrors(errors) || vehicleIdentifier === null || destinationLocationId === null) {
		return { ok: false, errors };
	}

	const vehicleFields =
		vehicleIdentifier.kind === 'vehicleId'
			? { vehicleId: vehicleIdentifier.value }
			: { registrationNumber: vehicleIdentifier.value };
	const data: CreateHandoverRequest = {
		...vehicleFields,
		destinationLocationId,
		...(values.medium === 'LOGISTIC_SERVICE'
			? {
					medium: 'LOGISTIC_SERVICE' as const,
					logisticServiceVehicleNumber,
				}
			: { runnerId }),
		...(remarks.length > 0 ? { remarks } : {}),
	};

	return { ok: true, data };
}

export type BuildAcceptHandoverResult =
	| { ok: true; data: AcceptHandoverRequest }
	| { ok: false; error: string };

export function buildAcceptHandoverRequest(vehicleIdRaw: string): BuildAcceptHandoverResult {
	const vehicleId = normalizeScannedId(vehicleIdRaw);
	if (vehicleId === null) {
		return { ok: false, error: getScannedIdError('vehicle') };
	}
	return { ok: true, data: { vehicleId } };
}

export type BuildDropoffHandoverResult =
	| { ok: true; data: DropoffHandoverRequest }
	| { ok: false; error: string };

export function buildDropoffHandoverRequest(locationIdRaw: string): BuildDropoffHandoverResult {
	const locationId = normalizeScannedId(locationIdRaw);
	if (locationId === null) {
		return { ok: false, error: getScannedIdError('destination location') };
	}
	return { ok: true, data: { locationId } };
}

// --- Expiry helpers --------------------------------------------------------

export function getHandoverRemainingMs(expiresAt: string | null, nowMs: number): number | null {
	if (expiresAt === null) {
		return null;
	}
	const expiresMs = Date.parse(expiresAt);
	if (Number.isNaN(expiresMs)) {
		return null;
	}
	return expiresMs - nowMs;
}

export function isHandoverExpired(expiresAt: string | null, nowMs: number): boolean {
	const remaining = getHandoverRemainingMs(expiresAt, nowMs);
	return remaining !== null && remaining <= 0;
}

export function formatHandoverCountdown(expiresAt: string | null, nowMs: number): string {
	if (expiresAt === null) {
		return 'No expiry';
	}
	const remaining = getHandoverRemainingMs(expiresAt, nowMs);
	if (remaining === null) {
		return '—';
	}
	if (remaining <= 0) {
		return 'Expired';
	}
	const totalSeconds = Math.floor(remaining / 1000);
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;
	if (minutes > 0) {
		return `${minutes}m ${String(seconds).padStart(2, '0')}s left`;
	}
	return `${seconds}s left`;
}

// --- Error mapping ---------------------------------------------------------

export type CustodyAction = 'dispatch' | 'accept' | 'dropoff';

export interface CustodyErrorLike {
	kind: string;
	status?: number;
	message: string;
}

const ACTION_NOUN: Record<CustodyAction, string> = {
	dispatch: 'Dispatching the vehicle',
	accept: 'Accepting the handover',
	dropoff: 'Requesting the dropoff',
};

/**
 * Maps normalized API errors to user-facing custody messages. Server
 * messages are preferred when present. Transport failures warn that the
 * mutation may already have succeeded so users refresh instead of blindly
 * retrying (mutations are never auto-retried either way).
 */
export function getCustodyErrorMessage(error: CustodyErrorLike, action: CustodyAction): string {
	const noun = ACTION_NOUN[action];

	if (error.kind === 'timeout') {
		return `${noun} timed out. The request may have succeeded, so refresh the vehicle list before trying again.`;
	}
	if (error.kind === 'network') {
		return `Unable to reach the server while ${noun.toLowerCase()}. Check your connection and refresh before trying again; the action may not have completed.`;
	}
	if (error.kind === 'invalid-response') {
		return `The server returned an unexpected response while ${noun.toLowerCase()}. It may have succeeded, so refresh the vehicle list before trying again.`;
	}
	if (error.kind === 'aborted') {
		return `${noun} was cancelled before it reached the server.`;
	}

	const serverMessage = error.message.trim();
	if (serverMessage.length > 0) {
		return serverMessage;
	}

	if (error.status === 410) {
		return 'This handover has expired. Ask the initiator to start again.';
	}
	if (error.status === 401) {
		return 'Your session has expired. Sign in again and refresh.';
	}
	if (error.status === 403) {
		return 'You are not allowed to complete this custody step.';
	}
	if (error.status === 404) {
		return 'Vehicle not found. Check the scanned QR code and try again.';
	}
	if (error.status === 409) {
		return 'Vehicle custody changed or another handover is pending. Refresh and try again.';
	}
	if (error.status === 400) {
		return 'Check the scanned details and try again.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return `${noun} failed. Please try again.`;
}
