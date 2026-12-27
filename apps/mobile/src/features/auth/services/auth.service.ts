import { isEmployeeRole } from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client';
import type { AuthEmployee, LoginInput, LoginResponse } from '../types';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isAuthEmployee(value: unknown): value is AuthEmployee {
	return (
		isRecord(value) &&
		typeof value.id === 'string' &&
		typeof value.employeeCode === 'string' &&
		typeof value.name === 'string' &&
		typeof value.email === 'string' &&
		(value.phone === null || typeof value.phone === 'string') &&
		isEmployeeRole(value.role) &&
		(value.locationId === null || typeof value.locationId === 'string')
	);
}

export function isLoginResponse(value: unknown): value is LoginResponse {
	return (
		isRecord(value) &&
		typeof value.accessToken === 'string' &&
		value.accessToken.length > 0 &&
		typeof value.refreshToken === 'string' &&
		value.refreshToken.length > 0 &&
		value.tokenType === 'Bearer' &&
		typeof value.expiresIn === 'number' &&
		Number.isFinite(value.expiresIn) &&
		value.expiresIn > 0 &&
		isAuthEmployee(value.employee)
	);
}

export async function login(input: LoginInput): Promise<LoginResponse> {
	const response = await apiRequest('/auth/login', {
		method: 'POST',
		body: JSON.stringify({
			identifier: input.identifier.trim(),
			password: input.password,
		}),
	});

	if (!isLoginResponse(response)) {
		throw new ApiError('invalid-response', 'Unexpected login response.');
	}

	return response;
}

/**
 * Rotates the refresh token through the native JSON body flow. Reuse of a
 * rotated token revokes the whole token family, so callers must serialize this
 * call through the session layer.
 */
export async function refreshAuthSession(refreshToken: string): Promise<LoginResponse> {
	const response = await apiRequest('/auth/refresh', {
		method: 'POST',
		body: JSON.stringify({ refreshToken }),
		skipAuthRefresh: true,
	});

	if (!isLoginResponse(response)) {
		throw new ApiError('invalid-response', 'Unexpected session response.');
	}

	return response;
}

export async function logoutAuthSession(refreshToken: string): Promise<void> {
	await apiRequest('/auth/logout', {
		method: 'POST',
		body: JSON.stringify({ refreshToken }),
		skipAuthRefresh: true,
	});
}
