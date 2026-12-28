import { parseQrCodeResponse, type QrCodeResponse } from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client.ts';

export type QrEntityKind = 'vehicle' | 'employee' | 'location';

export const qrKeys = {
	vehicle: (registrationNumber: string) =>
		['qr', 'vehicle', registrationNumber.toUpperCase()] as const,
	employee: (employeeId: string) => ['qr', 'employee', employeeId] as const,
	location: (locationId: string) => ['qr', 'location', locationId] as const,
};

function parseQrPayload(payload: unknown): QrCodeResponse {
	const parsed = parseQrCodeResponse(payload);
	if (parsed === null) {
		throw new ApiError('invalid-response', 'The server returned an unexpected QR code.');
	}
	return parsed;
}

export async function getVehicleQrCode(
	registrationNumber: string,
	signal?: AbortSignal,
): Promise<QrCodeResponse> {
	const value = encodeURIComponent(registrationNumber.trim());
	return parseQrPayload(await apiRequest(`/qr/vehicles/${value}`, { signal }));
}

export async function getEmployeeQrCode(
	employeeId: string,
	signal?: AbortSignal,
): Promise<QrCodeResponse> {
	return parseQrPayload(await apiRequest(`/qr/employees/${employeeId}`, { signal }));
}

export async function getLocationQrCode(
	locationId: string,
	signal?: AbortSignal,
): Promise<QrCodeResponse> {
	return parseQrPayload(await apiRequest(`/qr/locations/${locationId}`, { signal }));
}

export function getQrErrorMessage(error: unknown, kind: QrEntityKind): string {
	const label = kind === 'vehicle' ? 'vehicle' : kind === 'employee' ? 'employee' : 'location';
	if (!(error instanceof ApiError)) {
		return `Unable to generate the ${label} QR code right now. Please try again.`;
	}
	if (error.kind === 'timeout') {
		return `Generating the ${label} QR code timed out. Check your connection and try again.`;
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected QR code. Please try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to generate QR codes.';
	}
	if (error.status === 404) {
		return `${label.charAt(0).toUpperCase()}${label.slice(1)} not found.`;
	}
	if (error.status === 400) {
		return error.message || 'The QR request was invalid.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return `Unable to generate the ${label} QR code right now. Please try again.`;
}
