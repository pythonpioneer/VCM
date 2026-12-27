import { parseVehicleListResponse, type VehicleListResponse } from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client.ts';

export const vehicleKeys = {
	all: ['vehicles'] as const,
	list: () => ['vehicles', 'list'] as const,
};

export async function listVehicles(signal?: AbortSignal): Promise<VehicleListResponse> {
	const payload = await apiRequest('/vehicles', { signal });
	const parsed = parseVehicleListResponse(payload);
	if (parsed === null) {
		throw new ApiError('invalid-response', 'The server returned an unexpected vehicle list.');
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
