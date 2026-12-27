import { isEmployeeRole } from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client.ts';
import type { AuthEmployee, LoginInput, LoginResponse } from './types.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAuthEmployee(value: unknown): value is AuthEmployee {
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
		typeof value.refreshToken === 'string' &&
		value.tokenType === 'Bearer' &&
		typeof value.expiresIn === 'number' &&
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

export function getLoginErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to sign in right now. Please try again.';
	}

	if (error.kind === 'timeout') {
		return 'The request timed out. Check your connection and try again.';
	}

	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}

	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected response. Please try again.';
	}

	if (error.status === 401) {
		return 'Invalid credentials. Check your details and try again.';
	}

	if (error.status === 400) {
		return 'Check the details you entered and try again.';
	}

	if (error.status === 429) {
		return 'Too many sign-in attempts. Please wait and try again.';
	}

	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}

	return 'Unable to sign in right now. Please try again.';
}
