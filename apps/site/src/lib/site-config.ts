export const DEFAULT_SITE_URL = 'http://localhost:3000';
export const DEFAULT_WEB_APP_URL = 'http://localhost:3001';
export const DEFAULT_API_DOCS_URL = 'http://localhost:8000/docs';

const TRAILING_SLASH_PATTERN = /\/$/;

export const siteName = 'VCM';
export const siteTitle = 'VCM — Vehicle Custody Management';
export const siteDescription =
	'QR-verified vehicle custody, server-side location tracking, and an append-only movement history for vehicle operations teams.';

/**
 * Accepts only absolute HTTP(S) URLs without embedded credentials so public
 * link configuration can never be turned into a javascript: or credential leak.
 * Invalid values fall back to a safe local default.
 */
export function resolveHttpUrl(raw: string | undefined, fallback: string): string {
	const trimmed = raw?.trim();
	if (!trimmed) {
		return fallback;
	}

	let url: URL;
	try {
		url = new URL(trimmed);
	} catch {
		return fallback;
	}

	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		return fallback;
	}
	if (url.username.length > 0 || url.password.length > 0) {
		return fallback;
	}

	return url.toString().replace(TRAILING_SLASH_PATTERN, '');
}

export const siteConfig = {
	siteUrl: resolveHttpUrl(process.env.NEXT_PUBLIC_SITE_URL, DEFAULT_SITE_URL),
	webAppUrl: resolveHttpUrl(process.env.NEXT_PUBLIC_WEB_APP_URL, DEFAULT_WEB_APP_URL),
	apiDocsUrl: resolveHttpUrl(process.env.NEXT_PUBLIC_API_DOCS_URL, DEFAULT_API_DOCS_URL),
} as const;
