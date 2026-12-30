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

function resolveDevApiPort(raw: string | undefined): number {
	const value = raw?.trim();
	if (!value) {
		throw new Error(
			'Missing EXPO_PUBLIC_API_PORT: set it in apps/mobile/.env when deriving the API URL from the Expo dev host.',
		);
	}

	const port = Number(value);
	if (!Number.isInteger(port) || port < 1 || port > 65_535) {
		throw new Error(
			`Invalid EXPO_PUBLIC_API_PORT "${raw}": expected an integer between 1 and 65535.`,
		);
	}

	return port;
}

/**
 * Resolves the API base URL once at startup. An explicit EXPO_PUBLIC_API_URL
 * wins; otherwise development derives the API host from Expo's dev server host
 * so physical devices and emulators do not try to reach their own localhost.
 * The derived API port comes from EXPO_PUBLIC_API_PORT instead of a hardcoded
 * default. Android emulators map loopback hosts to 10.0.2.2, their host alias.
 * When neither URL nor dev host is available the app fails fast rather than
 * silently targeting a hardcoded localhost server.
 */
export function resolveApiBaseUrl(
	raw: string | undefined,
	devHostUri: string | undefined,
	platform: string,
	devApiPort: string | undefined,
): string {
	const value = raw?.trim();
	let candidate = value && value.length > 0 ? value : undefined;

	if (candidate === undefined) {
		const devHost = resolveDevHost(devHostUri);
		if (devHost === undefined) {
			throw new Error(
				'Missing EXPO_PUBLIC_API_URL: set it in apps/mobile/.env when no Expo dev server host is available.',
			);
		}
		const port = resolveDevApiPort(devApiPort);
		const reachableHost =
			platform === 'android' && LOOPBACK_HOSTS.has(devHost) ? ANDROID_EMULATOR_HOST : devHost;
		candidate = `http://${reachableHost}:${port}`;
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
