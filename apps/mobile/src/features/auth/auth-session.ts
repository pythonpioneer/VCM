import { ApiError, configureApiAuthHandlers } from '@/lib/api-client';
import { queryClient } from '@/lib/query-client';
import { isLoginResponse, logoutAuthSession, refreshAuthSession } from './services/auth.service';
import {
	AuthStorageError,
	clearStoredSession,
	createStoredSession,
	readStoredSession,
	type StoredSession,
	writeStoredSession,
} from './services/auth-storage';
import type { AuthEmployee, LoginResponse } from './types';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';
export type SessionNotice = 'session-expired';

export interface AuthSessionState {
	status: AuthStatus;
	employee: AuthEmployee | null;
	error: string | undefined;
	notice: SessionNotice | undefined;
}

const REFRESH_SKEW_MS = 30_000;

const initialState: AuthSessionState = {
	status: 'loading',
	employee: null,
	error: undefined,
	notice: undefined,
};

let state: AuthSessionState = initialState;
let currentSession: StoredSession | null = null;
let refreshPromise: Promise<boolean> | null = null;
let bootstrapPromise: Promise<void> | null = null;
let logoutPromise: Promise<void> | null = null;
let isSigningOut = false;
const listeners = new Set<() => void>();

function isUnauthorizedError(error: unknown): boolean {
	return error instanceof ApiError && error.kind === 'http' && error.status === 401;
}

function setState(next: AuthSessionState): void {
	state = next;
	for (const listener of listeners) {
		listener();
	}
}

export function getAuthSessionSnapshot(): AuthSessionState {
	return state;
}

export function subscribeAuthSession(listener: () => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

function applyAuthenticated(employee: AuthEmployee): void {
	setState({
		status: 'authenticated',
		employee,
		error: undefined,
		notice: undefined,
	});
}

function clearLocalSession(notice?: SessionNotice): void {
	currentSession = null;
	queryClient.clear();
	setState({
		status: 'anonymous',
		employee: null,
		error: undefined,
		notice,
	});
}

function expireMobileSession(): void {
	if (
		currentSession === null &&
		state.status === 'anonymous' &&
		state.notice === 'session-expired'
	) {
		return;
	}
	clearLocalSession('session-expired');
	// The server has already rejected the refresh token; removing the stored
	// copy is best-effort cleanup so the user is not trapped behind an error.
	clearStoredSession().catch(() => undefined);
}

function getRestoreErrorMessage(error: unknown): string {
	if (error instanceof AuthStorageError) {
		return error.message;
	}
	if (error instanceof ApiError) {
		if (error.kind === 'timeout') {
			return 'Restoring your session timed out. Check your connection and try again.';
		}
		if (error.kind === 'network') {
			return 'Unable to reach the server to restore your session. Check your connection and try again.';
		}
		if (error.kind === 'invalid-response') {
			return 'The server returned an unexpected session response. Please try again.';
		}
		if (error.status !== undefined && error.status >= 500) {
			return 'The server is unavailable right now. Please try again shortly.';
		}
	}
	return 'Unable to restore your session right now. Please try again.';
}

/**
 * Serializes refresh calls for the whole app. The API rotates refresh tokens
 * and revokes the token family on reuse, so concurrent requests must share one
 * in-flight refresh instead of sending the same token twice.
 */
function refreshAccessToken(): Promise<boolean> {
	if (refreshPromise !== null) {
		return refreshPromise;
	}
	const session = currentSession;
	if (session === null) {
		return Promise.resolve(false);
	}

	refreshPromise = (async () => {
		try {
			const payload = await refreshAuthSession(session.refreshToken);
			if (!isLoginResponse(payload)) {
				throw new ApiError('invalid-response', 'Unexpected session response.');
			}
			const nextSession = createStoredSession(payload);
			// Keep the rotated token in memory even if secure storage is
			// temporarily unavailable; reusing the old token would revoke the family.
			currentSession = nextSession;
			try {
				await writeStoredSession(nextSession);
			} catch {
				// The next successful refresh retries persistence. A restart before
				// then drops the session and requires signing in again.
			}
			applyAuthenticated(nextSession.employee);
			return true;
		} catch (error) {
			if (isUnauthorizedError(error)) {
				expireMobileSession();
				return false;
			}
			throw error;
		}
	})().finally(() => {
		refreshPromise = null;
	});

	return refreshPromise;
}

/**
 * Saves a fresh login before exposing the authenticated state. If secure
 * storage fails the login is rejected instead of becoming memory-only.
 */
export async function establishMobileSession(session: LoginResponse): Promise<void> {
	const stored = createStoredSession(session);
	await writeStoredSession(stored);
	currentSession = stored;
	queryClient.clear();
	applyAuthenticated(stored.employee);
}

async function performLogout(): Promise<void> {
	// Wait for an in-flight refresh to settle so logout revokes the newest
	// rotated refresh token rather than an already-revoked predecessor.
	const pendingRefresh = refreshPromise;
	if (pendingRefresh !== null) {
		try {
			await pendingRefresh;
		} catch {
			// A failed refresh may or may not have rotated server-side. Logout is
			// idempotent, so still attempt to revoke the last known token below.
		}
	}

	isSigningOut = true;
	try {
		const session = currentSession;
		if (session !== null) {
			await logoutAuthSession(session.refreshToken);
		}
		// Clear secure storage before dropping local state. If deletion fails the
		// caller can retry logout; the server token is already revoked.
		await clearStoredSession();
		clearLocalSession();
	} finally {
		isSigningOut = false;
	}
}

export function logoutMobileSession(): Promise<void> {
	if (logoutPromise !== null) {
		return logoutPromise;
	}
	logoutPromise = performLogout().finally(() => {
		logoutPromise = null;
	});
	return logoutPromise;
}

async function restoreSession(): Promise<void> {
	try {
		const stored = await readStoredSession();
		if (stored === null) {
			clearLocalSession();
			return;
		}

		currentSession = stored;
		const now = Date.now();
		if (stored.expiresAt <= now) {
			// An expired access token cannot authorize requests, so refreshing must
			// finish (or fail retryably) before the app opens.
			await refreshAccessToken();
			return;
		}

		applyAuthenticated(stored.employee);
		if (stored.expiresAt - now <= REFRESH_SKEW_MS) {
			refreshAccessToken().catch(() => undefined);
		}
	} catch (error) {
		setState({
			status: 'error',
			employee: null,
			error: getRestoreErrorMessage(error),
			notice: undefined,
		});
	}
}

export function bootstrapMobileSession(): Promise<void> {
	if (bootstrapPromise !== null) {
		return bootstrapPromise;
	}
	bootstrapPromise = restoreSession();
	return bootstrapPromise;
}

export function retryMobileSessionBootstrap(): Promise<void> {
	bootstrapPromise = null;
	setState({ status: 'loading', employee: null, error: undefined, notice: undefined });
	return bootstrapMobileSession();
}

async function handleApiRefresh(): Promise<boolean> {
	// Logout owns the refresh token while it is running; refusing new refreshes
	// prevents a rotation racing the revocation request.
	if (isSigningOut || currentSession === null) {
		return false;
	}
	return refreshAccessToken();
}

function handleSessionExpired(): void {
	if (isSigningOut) {
		return;
	}
	expireMobileSession();
}

configureApiAuthHandlers({
	getAccessToken: () => currentSession?.accessToken,
	refresh: handleApiRefresh,
	onSessionExpired: handleSessionExpired,
});
