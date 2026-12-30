const DEFAULT_API_BASE_PATH = '/api';
const TRAILING_SLASHES = /\/+$/;

/**
 * Resolves the API base URL once at startup. Relative paths (the default
 * `/api`) are proxied by Vite in development and by the web server in
 * production; absolute URLs target a separate API origin.
 */
export function resolveApiBaseUrl(raw: string | undefined): string {
	const value = raw?.trim();
	if (!value) {
		return DEFAULT_API_BASE_PATH;
	}

	if (value.startsWith('/')) {
		return value.replace(TRAILING_SLASHES, '') || '/';
	}

	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		throw new Error('Invalid VITE_API_URL: expected an http(s) URL or an absolute path.');
	}

	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
		throw new Error('Invalid VITE_API_URL: only http and https URLs are supported.');
	}

	return value.replace(TRAILING_SLASHES, '');
}

export const env = {
	apiBaseUrl: resolveApiBaseUrl(import.meta.env.VITE_API_URL),
};
