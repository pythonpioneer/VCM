import {
	buildVehicleQueryString,
	type CreateVehicleRequest,
	normalizeVehicleFilters,
	parseVehicleHistoryResponse,
	parseVehicleListItem,
	parseVehicleListResponse,
	type VehicleFilters,
	type VehicleHistoryResponse,
	type VehicleListItem,
	type VehicleListResponse,
} from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client.ts';

export const vehicleKeys = {
	all: ['vehicles'] as const,
	lists: () => ['vehicles', 'list'] as const,
	list: (filters: VehicleFilters) =>
		['vehicles', 'list', normalizeVehicleFilters(filters)] as const,
	histories: () => ['vehicles', 'history'] as const,
	historyById: (vehicleId: string) => ['vehicles', 'history', 'id', vehicleId] as const,
	historyByRegistration: (registrationNumber: string) =>
		['vehicles', 'history', 'registration', registrationNumber.trim().toUpperCase()] as const,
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
		return 'Creating the vehicle timed out. Check the list before trying again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The vehicle may have been created, but the server returned an unexpected response. Refresh the list before trying again.';
	}
	if (error.status === 409) {
		return 'A vehicle with this code, chassis, engine, registration, or QR identifier already exists.';
	}
	if (error.status === 400) {
		const message = error.message.trim();
		return message.length > 0 ? message : 'Check the vehicle details and try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to create vehicles.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to create the vehicle right now. Please try again.';
}

export async function getVehicleHistoryById(
	vehicleId: string,
	signal?: AbortSignal,
): Promise<VehicleHistoryResponse> {
	const payload = await apiRequest(`/vehicles/${encodeURIComponent(vehicleId)}/history`, {
		signal,
	});
	const parsed = parseVehicleHistoryResponse(payload);
	if (parsed === null) {
		throw new ApiError(
			'invalid-response',
			'The server returned an unexpected vehicle history.',
		);
	}
	return parsed;
}

export async function getVehicleHistoryByRegistration(
	registrationNumber: string,
	signal?: AbortSignal,
): Promise<VehicleHistoryResponse> {
	const payload = await apiRequest(
		`/vehicles/registration/${encodeURIComponent(registrationNumber.trim())}/history`,
		{ signal },
	);
	const parsed = parseVehicleHistoryResponse(payload);
	if (parsed === null) {
		throw new ApiError(
			'invalid-response',
			'The server returned an unexpected vehicle history.',
		);
	}
	return parsed;
}

export function getVehicleHistoryErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to load custody history right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Loading custody history timed out. Check your connection and try again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected custody history. Please try again.';
	}
	if (error.status === 401) {
		return 'Your session is no longer valid. Please sign in again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to view custody history.';
	}
	if (error.status === 404) {
		return 'Vehicle not found. It may have been removed or the registration number is incorrect.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to load custody history right now. Please try again.';
}
