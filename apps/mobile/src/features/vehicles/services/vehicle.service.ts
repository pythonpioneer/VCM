import {
	buildVehicleQueryString,
	type CreateVehicleRequest,
	normalizeVehicleFilters,
	parseVehicleListItem,
	parseVehicleListResponse,
	parseVehicleQrResponse,
	type VehicleFilters,
	type VehicleListItem,
	type VehicleListResponse,
	type VehicleQrResponse,
} from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client';

export const vehicleKeys = {
	all: ['vehicles'] as const,
	lists: () => ['vehicles', 'list'] as const,
	list: (filters: VehicleFilters) =>
		['vehicles', 'list', normalizeVehicleFilters(filters)] as const,
	qr: (vehicleId: string) => ['vehicles', 'qr', vehicleId] as const,
};

export async function listVehicles(
	filters: VehicleFilters,
	signal?: AbortSignal,
): Promise<VehicleListResponse> {
	const payload = await apiRequest(`/vehicles${buildVehicleQueryString(filters)}`, { signal });
	const parsed = parseVehicleListResponse(payload);
	if (parsed === null) {
		throw new ApiError('invalid-response', 'The server returned an unexpected vehicle list.');
	}
	return parsed;
}

export async function createVehicle(input: CreateVehicleRequest): Promise<VehicleListItem> {
	const payload = await apiRequest('/vehicles', {
		method: 'POST',
		body: JSON.stringify(input),
	});
	const parsed = parseVehicleListItem(payload);
	if (parsed === null) {
		throw new ApiError('invalid-response', 'The server returned an unexpected vehicle record.');
	}
	return parsed;
}

/** Fetches the QR payload (the vehicle UUID) from the ADMIN/OM-only endpoint. */
export async function getVehicleQrCode(
	vehicleId: string,
	signal?: AbortSignal,
): Promise<VehicleQrResponse> {
	const payload = await apiRequest(`/vehicles/${vehicleId}/qr`, { signal });
	const parsed = parseVehicleQrResponse(payload);
	if (parsed === null) {
		throw new ApiError(
			'invalid-response',
			'The server returned an unexpected vehicle QR code.',
		);
	}
	return parsed;
}

export function getVehicleQrErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to generate the QR code right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Generating the QR code timed out. Check your connection and try again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected QR code. Please try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to generate vehicle QR codes.';
	}
	if (error.status === 404) {
		return 'Vehicle not found.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to generate the QR code right now. Please try again.';
}

export function getVehicleListErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to load vehicles right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Loading vehicles timed out. Check your connection and try again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected vehicle list. Please try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to view vehicles.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to load vehicles right now. Please try again.';
}

export function getCreateVehicleErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to create the vehicle right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Creating the vehicle timed out. Please try again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected response. Please try again.';
	}
	if (error.status === 409) {
		return error.message || 'A vehicle with this code or chassis number already exists.';
	}
	if (error.status === 404) {
		return 'Selected location was not found. Refresh locations and try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to create vehicles.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	if (error.status === 400) {
		return error.message || 'Please check the vehicle details and try again.';
	}
	return error.message || 'Unable to create the vehicle right now. Please try again.';
}
