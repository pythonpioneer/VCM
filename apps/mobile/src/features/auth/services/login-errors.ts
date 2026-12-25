import { ApiError } from '@/lib/api-client';
import { AuthStorageError } from './auth-storage';

export function getLoginErrorMessage(error: unknown): string {
	if (error instanceof AuthStorageError) {
		return 'Signed in, but your session could not be saved securely on this device. Please try again.';
	}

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
