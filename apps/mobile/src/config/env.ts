const DEFAULT_API_URL = 'http://localhost:8000';
const TRAILING_SLASHES = /\/+$/;

/**
 * Resolves the API base URL from Expo public config at bundle time. Physical
 * devices and Android emulators need an address reachable from the device
 * (for example a LAN IP or `http://10.0.2.2:8000`).
 */
function resolveApiBaseUrl(raw: string | undefined): string {
	const value = raw?.trim();
	const candidate = value && value.length > 0 ? value : DEFAULT_API_URL;

	let parsed: URL;
	try {
		parsed = new URL(candidate);
	} catch {
		throw new Error(
			'Invalid EXPO_PUBLIC_API_URL: expected an http(s) URL such as http://localhost:8000.',
		);
	}

	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
		throw new Error('Invalid EXPO_PUBLIC_API_URL: only http and https URLs are supported.');
	}

	return candidate.replace(TRAILING_SLASHES, '');
}

export const env = {
	apiBaseUrl: resolveApiBaseUrl(process.env.EXPO_PUBLIC_API_URL),
};
