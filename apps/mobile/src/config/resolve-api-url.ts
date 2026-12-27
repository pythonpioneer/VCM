const DEFAULT_API_URL = 'http://localhost:8000';
const DEFAULT_API_PORT = '8000';
const TRAILING_SLASHES = /\/+$/;
const ANDROID_EMULATOR_HOST = '10.0.2.2';
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

function resolveDevHost(devHostUri: string | undefined): string | undefined {
	const value = devHostUri?.trim();
	if (!value) {
		return undefined;
	}

	try {
		// Expo can report hostUri with or without a scheme depending on the runtime.
		const parsed = new URL(value.includes('://') ? value : `http://${value}`);
		return parsed.hostname.length > 0 ? parsed.hostname : undefined;
	} catch {
		return undefined;
	}
}

/**
 * Resolves the API base URL once at startup. An explicit env value wins;
 * otherwise development derives the API host from Expo's dev server host so
 * physical devices and emulators do not try to reach their own localhost.
 * Android emulators map loopback hosts to 10.0.2.2, their host machine alias.
 */
export function resolveApiBaseUrl(
	raw: string | undefined,
	devHostUri: string | undefined,
	platform: string,
): string {
	const value = raw?.trim();
	let candidate = value && value.length > 0 ? value : undefined;

	if (candidate === undefined) {
		const devHost = resolveDevHost(devHostUri);
		if (devHost !== undefined) {
			const reachableHost =
				platform === 'android' && LOOPBACK_HOSTS.has(devHost)
					? ANDROID_EMULATOR_HOST
					: devHost;
			candidate = `http://${reachableHost}:${DEFAULT_API_PORT}`;
		} else {
			candidate = DEFAULT_API_URL;
		}
	}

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
