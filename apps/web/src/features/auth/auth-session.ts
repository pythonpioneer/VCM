import { queryClient } from '@/app/query-client.ts';
import { ApiError, apiRequest, configureApiAuthHandlers } from '@/lib/api-client.ts';
import { isLoginResponse } from './auth.service.ts';
import type { AuthEmployee, LoginResponse } from './types.ts';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous' | 'error';
export type SessionNotice = 'session-expired';

export interface AuthSessionState {
	status: AuthStatus;
	employee: AuthEmployee | null;
	error: string | undefined;
	notice: SessionNotice | undefined;
}

type AuthBroadcastMessage = { type: 'login' } | { type: 'logout' };

const initialState: AuthSessionState = {
	status: 'loading',
	employee: null,
	error: undefined,
	notice: undefined,
};

let state: AuthSessionState = initialState;
const listeners = new Set<() => void>();
let refreshPromise: Promise<LoginResponse> | null = null;
let bootstrapPromise: Promise<void> | null = null;

const authChannel =
	typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('vcm-auth-session');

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

function broadcast(message: AuthBroadcastMessage): void {
	authChannel?.postMessage(message);
}

function clearLocalSession(notice?: SessionNotice): void {
	queryClient.clear();
	setState({
		status: 'anonymous',
		employee: null,
		error: undefined,
		notice,
	});
}

function applyAuthenticated(employee: AuthEmployee): void {
	setState({
		status: 'authenticated',
		employee,
		error: undefined,
		notice: undefined,
	});
}

/**
 * Serializes refresh calls across tabs when the browser supports Web Locks.
 * The API rotates refresh tokens and treats reuse as theft, so two tabs must
 * never send the same refresh cookie concurrently.
 */
async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
	if (typeof navigator === 'undefined' || navigator.locks === undefined) {
		return task();
	}
	return navigator.locks.request('vcm-auth-refresh', task);
}

async function requestSessionRefresh(): Promise<LoginResponse> {
	if (refreshPromise === null) {
		refreshPromise = withRefreshLock(async () => {
			const payload = await apiRequest('/auth/refresh', {
				method: 'POST',
				skipAuthRefresh: true,
			});
			if (!isLoginResponse(payload)) {
				throw new ApiError('invalid-response', 'Unexpected session response.');
			}
			return payload;
		}).finally(() => {
			refreshPromise = null;
		});
	}
	return refreshPromise;
}

function getRestoreErrorMessage(error: unknown): string {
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

async function handleApiRefresh(): Promise<boolean> {
	try {
		const session = await requestSessionRefresh();
		applyAuthenticated(session.employee);
		return true;
	} catch (error) {
		if (isUnauthorizedError(error)) {
			expireWebSession();
			return false;
		}
		throw error;
	}
}

/**
 * Restores the employee snapshot from the HttpOnly refresh cookie on page load.
 * Network failures keep the user on a retryable state instead of treating the
 * session as revoked.
 */
export function bootstrapWebSession(): Promise<void> {
	if (bootstrapPromise !== null) {
		return bootstrapPromise;
	}

	bootstrapPromise = (async () => {
		try {
			const session = await requestSessionRefresh();
			applyAuthenticated(session.employee);
		} catch (error) {
			if (isUnauthorizedError(error)) {
				clearLocalSession();
				return;
			}
			setState({
				status: 'error',
				employee: null,
				error: getRestoreErrorMessage(error),
				notice: undefined,
			});
		}
	})();

	return bootstrapPromise;
}

export function retryWebSessionBootstrap(): Promise<void> {
	bootstrapPromise = null;
	setState({ status: 'loading', employee: null, error: undefined, notice: undefined });
	return bootstrapWebSession();
}

export function establishWebSession(session: LoginResponse): void {
	// The API has already set the HttpOnly cookies; only the non-sensitive
	// employee snapshot is kept in memory for rendering.
	queryClient.clear();
	applyAuthenticated(session.employee);
	broadcast({ type: 'login' });
}

export async function logoutWebSession(): Promise<void> {
	// Wait for the API to revoke the refresh token and clear cookies. If this
	// fails, keeping the local session lets the user retry instead of leaving
	// live server-side credentials behind an apparently signed-out UI.
	await apiRequest('/auth/logout', { method: 'POST', skipAuthRefresh: true });
	clearLocalSession();
	broadcast({ type: 'logout' });
}

export function expireWebSession(): void {
	if (state.status === 'anonymous' && state.notice === 'session-expired') {
		return;
	}
	clearLocalSession('session-expired');
	broadcast({ type: 'logout' });
}

async function syncAfterRemoteLogin(): Promise<void> {
	if (state.status === 'authenticated') {
		return;
	}
	try {
		const session = await requestSessionRefresh();
		applyAuthenticated(session.employee);
	} catch {
		// A failed cross-tab sync leaves this tab on its current public screen;
		// the next navigation still runs the normal guard and refresh flow.
	}
}

if (authChannel !== null) {
	authChannel.onmessage = (event: MessageEvent<unknown>) => {
		const message: unknown = event.data;
		if (typeof message !== 'object' || message === null || !('type' in message)) {
			return;
		}
		if (message.type === 'logout') {
			clearLocalSession();
			return;
		}
		if (message.type === 'login') {
			syncAfterRemoteLogin().catch(() => undefined);
		}
	};
}

configureApiAuthHandlers({
	refresh: handleApiRefresh,
	onSessionExpired: expireWebSession,
});

if (import.meta.hot) {
	import.meta.hot.dispose(() => {
		authChannel?.close();
		configureApiAuthHandlers(undefined);
	});
}
