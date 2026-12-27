import { env } from '@/config/env';

const REQUEST_TIMEOUT_MS = 15_000;
const AUTH_ENDPOINTS = new Set(['/auth/login', '/auth/refresh', '/auth/logout']);

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'invalid-response' | 'aborted';

export class ApiError extends Error {
	readonly kind: ApiErrorKind;
	readonly status: number | undefined;

	constructor(kind: ApiErrorKind, message: string, status?: number) {
		super(message);
		this.name = 'ApiError';
		this.kind = kind;
		this.status = status;
	}
}

export interface ApiRequestInit extends RequestInit {
	/** Prevents the automatic refresh-and-retry flow for auth calls. */
	skipAuthRefresh?: boolean;
}

interface ApiAuthHandlers {
	getAccessToken: () => string | undefined;
	refresh: () => Promise<boolean>;
	onSessionExpired: () => void;
}

interface RawResponse {
	status: number;
	ok: boolean;
	statusText: string;
	body: string;
}

let authHandlers: ApiAuthHandlers | undefined;

/**
 * Connects the transport to the native session layer without importing React
 * state into the API client. The session module registers these handlers once.
 */
export function configureApiAuthHandlers(handlers: ApiAuthHandlers | undefined): void {
	authHandlers = handlers;
}

function readServerMessage(payload: unknown): string | undefined {
	if (typeof payload !== 'object' || payload === null || !('message' in payload)) {
		return undefined;
	}

	const message = payload.message;
	if (typeof message !== 'string') {
		return undefined;
	}

	const trimmed = message.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

function isAuthEndpoint(path: string): boolean {
	const pathname = path.split('?')[0] ?? path;
	return AUTH_ENDPOINTS.has(pathname);
}

function createRequestSignal(externalSignal: AbortSignal | null | undefined): {
	signal: AbortSignal;
	timedOut: () => boolean;
	cleanup: () => void;
} {
	const controller = new AbortController();
	let didTimeout = false;
	const timeout = setTimeout(() => {
		didTimeout = true;
		controller.abort();
	}, REQUEST_TIMEOUT_MS);
	const handleExternalAbort = () => controller.abort();

	if (externalSignal?.aborted) {
		controller.abort();
	} else {
		externalSignal?.addEventListener('abort', handleExternalAbort, { once: true });
	}

	return {
		signal: controller.signal,
		timedOut: () => didTimeout,
		cleanup: () => {
			clearTimeout(timeout);
			externalSignal?.removeEventListener('abort', handleExternalAbort);
		},
	};
}

/**
 * Performs one request and consumes the body while the timeout is still armed,
 * so a stalled response body is also treated as a timeout.
 */
async function fetchRaw(path: string, init: ApiRequestInit): Promise<RawResponse> {
	const { signal, timedOut, cleanup } = createRequestSignal(init.signal);
	const headers = new Headers(init.headers);
	if (!headers.has('Accept')) {
		headers.set('Accept', 'application/json');
	}
	if (
		init.body !== undefined &&
		init.body !== null &&
		!(init.body instanceof FormData) &&
		!headers.has('Content-Type')
	) {
		headers.set('Content-Type', 'application/json');
	}

	const accessToken = authHandlers?.getAccessToken();
	if (accessToken !== undefined && accessToken.length > 0 && !headers.has('Authorization')) {
		headers.set('Authorization', `Bearer ${accessToken}`);
	}

	try {
		const response = await fetch(`${env.apiBaseUrl}${path}`, {
			...init,
			headers,
			signal,
		});
		const body = response.status === 204 ? '' : await response.text();
		return {
			status: response.status,
			ok: response.ok,
			statusText: response.statusText,
			body,
		};
	} catch (error) {
		if (error instanceof ApiError) {
			throw error;
		}
		if (timedOut()) {
			throw new ApiError('timeout', 'The request timed out.');
		}
		if (init.signal?.aborted || (error instanceof Error && error.name === 'AbortError')) {
			throw new ApiError('aborted', 'The request was cancelled.');
		}
		throw new ApiError('network', 'The network request failed.');
	} finally {
		cleanup();
	}
}

function parseErrorResponse(response: RawResponse): ApiError {
	let payload: unknown;
	try {
		payload = JSON.parse(response.body);
	} catch {
		payload = undefined;
	}
	return new ApiError('http', readServerMessage(payload) ?? response.statusText, response.status);
}

function parseSuccessResponse(response: RawResponse): unknown {
	if (response.status === 204) {
		return undefined;
	}
	try {
		const payload: unknown = JSON.parse(response.body);
		return payload;
	} catch {
		throw new ApiError('invalid-response', 'The server returned an invalid response.');
	}
}

function settleResponse(response: RawResponse): unknown {
	if (!response.ok) {
		throw parseErrorResponse(response);
	}
	return parseSuccessResponse(response);
}

/**
 * Thin fetch wrapper for JSON APIs. It attaches the bearer access token,
 * normalizes failures into ApiError, and refreshes once after a 401 before
 * retrying a protected request.
 */
export async function apiRequest(path: string, init: ApiRequestInit = {}): Promise<unknown> {
	const response = await fetchRaw(path, init);

	if (
		response.status !== 401 ||
		init.skipAuthRefresh === true ||
		isAuthEndpoint(path) ||
		authHandlers === undefined
	) {
		return settleResponse(response);
	}

	const refreshed = await authHandlers.refresh();
	if (!refreshed) {
		authHandlers.onSessionExpired();
		throw parseErrorResponse(response);
	}

	const retried = await fetchRaw(path, init);
	if (retried.status === 401) {
		authHandlers.onSessionExpired();
	}
	return settleResponse(retried);
}
