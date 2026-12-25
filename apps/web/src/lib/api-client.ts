import { env } from '@/config/env.ts';

const REQUEST_TIMEOUT_MS = 15_000;

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'invalid-response';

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

/**
 * Thin fetch wrapper for JSON APIs. It normalizes failures into ApiError so
 * callers can map errors without parsing response bodies themselves.
 */
export async function apiRequest(path: string, init: RequestInit = {}): Promise<unknown> {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

	try {
		const response = await fetch(`${env.apiBaseUrl}${path}`, {
			...init,
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
				...init.headers,
			},
			// Web sessions live in HttpOnly cookies set by the API.
			credentials: 'include',
			signal: controller.signal,
		});

		if (!response.ok) {
			let payload: unknown;
			try {
				payload = await response.json();
			} catch {
				payload = undefined;
			}
			throw new ApiError(
				'http',
				readServerMessage(payload) ?? response.statusText,
				response.status,
			);
		}

		if (response.status === 204) {
			return undefined;
		}

		try {
			const payload: unknown = await response.json();
			return payload;
		} catch {
			throw new ApiError('invalid-response', 'The server returned an invalid response.');
		}
	} catch (error) {
		if (error instanceof ApiError) {
			throw error;
		}
		if (error instanceof DOMException && error.name === 'AbortError') {
			throw new ApiError('timeout', 'The request timed out.');
		}
		throw new ApiError('network', 'The network request failed.');
	} finally {
		clearTimeout(timeout);
	}
}
