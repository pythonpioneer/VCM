import {
	buildEmployeeQueryString,
	type CreateEmployeeRequest,
	type Employee,
	type EmployeeFilters,
	type EmployeeListResponse,
	normalizeEmployeeFilters,
	parseEmployee,
	parseEmployeeListResponse,
} from '@vcm/shared/contracts';
import { ApiError, apiRequest } from '@/lib/api-client.ts';

export const employeeKeys = {
	all: ['employees'] as const,
	lists: () => ['employees', 'list'] as const,
	list: (filters: EmployeeFilters) =>
		['employees', 'list', normalizeEmployeeFilters(filters)] as const,
};

export async function listEmployees(
	filters: EmployeeFilters,
	signal?: AbortSignal,
): Promise<EmployeeListResponse> {
	const payload = await apiRequest(`/employees${buildEmployeeQueryString(filters)}`, { signal });
	const parsed = parseEmployeeListResponse(payload);
	if (parsed === null) {
		throw new ApiError('invalid-response', 'The server returned an unexpected employee list.');
	}
	return parsed;
}

export async function getCurrentEmployee(signal?: AbortSignal): Promise<Employee> {
	const payload = await apiRequest('/employees/me', { signal });
	const parsed = parseEmployee(payload);
	if (parsed === null) {
		throw new ApiError('invalid-response', 'The server returned an unexpected profile.');
	}
	return parsed;
}

export async function createEmployee(input: CreateEmployeeRequest): Promise<Employee> {
	const payload = await apiRequest('/employees', {
		method: 'POST',
		body: JSON.stringify(input),
	});
	const parsed = parseEmployee(payload);
	if (parsed === null) {
		throw new ApiError(
			'invalid-response',
			'The server returned an unexpected employee record.',
		);
	}
	return parsed;
}

export function getEmployeeListErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to load employees right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Loading employees timed out. Check your connection and try again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected employee list. Please try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to view the employee directory.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to load employees right now. Please try again.';
}

export function getProfileErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to load your profile right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Loading your profile timed out. Check your connection and try again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The server returned an unexpected profile. Please try again.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to load your profile right now. Please try again.';
}

export function getCreateEmployeeErrorMessage(error: unknown): string {
	if (!(error instanceof ApiError)) {
		return 'Unable to create the employee right now. Please try again.';
	}
	if (error.kind === 'timeout') {
		return 'Creating the employee timed out. Check the directory before trying again.';
	}
	if (error.kind === 'network') {
		return 'Unable to reach the server. Check your connection and try again.';
	}
	if (error.kind === 'invalid-response') {
		return 'The employee may have been created, but the server returned an unexpected response. Refresh the directory before trying again.';
	}
	if (error.status === 409) {
		return 'An employee with this employee code or email already exists.';
	}
	if (error.status === 400) {
		const message = error.message.trim();
		return message.length > 0 ? message : 'Check the employee details and try again.';
	}
	if (error.status === 403) {
		return 'You do not have permission to create employees.';
	}
	if (error.status !== undefined && error.status >= 500) {
		return 'The server is unavailable right now. Please try again shortly.';
	}
	return 'Unable to create the employee right now. Please try again.';
}
