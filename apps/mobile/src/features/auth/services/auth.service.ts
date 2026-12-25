import { ApiError, apiRequest } from '@/lib/api-client';
import type { AuthEmployee, LoginInput, LoginResponse } from '../types';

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
		typeof value.role === 'string' &&
		(value.locationId === null || typeof value.locationId === 'string')
	);
}

function isLoginResponse(value: unknown): value is LoginResponse {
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
