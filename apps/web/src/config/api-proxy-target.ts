const TRAILING_SLASHES = /\/+$/;

/**
 * Resolves the development/preview API proxy target from API_PROXY_TARGET.
 * The value is required so the API server origin lives in apps/web/.env
 * instead of a hardcoded localhost fallback in vite.config.ts.
 */
export function resolveApiProxyTarget(raw: string | undefined): string {
	const value = raw?.trim();
	if (!value) {
		throw new Error('Missing required API_PROXY_TARGET in apps/web/.env for dev/preview.');
	}

	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		throw new Error('Invalid API_PROXY_TARGET: expected an absolute http(s) URL.');
	}

	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
		throw new Error('Invalid API_PROXY_TARGET: only http and https URLs are supported.');
	}
	if (parsed.username.length > 0 || parsed.password.length > 0) {
		throw new Error('Invalid API_PROXY_TARGET: credentials are not allowed.');
	}

	return parsed.toString().replace(TRAILING_SLASHES, '');
}
