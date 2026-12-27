import { type LocationListResponse, parseLocationListResponse } from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client.ts';

export const locationKeys = {
	all: ['locations'] as const,
};

export async function listLocations(signal?: AbortSignal): Promise<LocationListResponse> {
	const payload = await apiRequest('/locations', { signal });
	const parsed = parseLocationListResponse(payload);
	if (parsed === null) {
		throw new ApiError('invalid-response', 'The server returned an unexpected location list.');
	}
	return parsed;
}

export function getLocationsErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to load locations right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Loading locations timed out. Check your connection and try again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server to load locations. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected location list. Please try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to view locations.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to load locations right now. Please try again.';
}
