const TRAILING_SLASH_PATTERN = /\/+$/;

export const siteName = 'VCM';
export const siteTitle = 'VCM - Vehicle Custody Management';
export const githubUrl = 'https://github.com/pythonpioneer/VCM';
export const siteDescription =
	'QR-verified vehicle custody, server-side location tracking, and an append-only movement history for vehicle operations teams.';

export interface SiteConfigEnv {
	readonly [name: string]: string | undefined;
	NEXT_PUBLIC_SITE_URL?: string;
	NEXT_PUBLIC_WEB_APP_URL?: string;
	NEXT_PUBLIC_API_DOCS_URL?: string;
}

export interface SiteConfig {
	siteUrl: string;
	webAppUrl: string;
	apiDocsUrl: string;
}

type SiteUrlEnvName =
	| 'NEXT_PUBLIC_SITE_URL'
	| 'NEXT_PUBLIC_WEB_APP_URL'
	| 'NEXT_PUBLIC_API_DOCS_URL';

/**
 * Resolves a required public URL from the environment. Missing or invalid
 * values fail fast instead of silently falling back to hardcoded hosts, so
 * every deployment (including local development) configures its links in .env.
 * Only absolute HTTP(S) URLs without embedded credentials are accepted.
 */
export function resolveRequiredHttpUrl(name: SiteUrlEnvName, raw: string | undefined): string {
	const trimmed = raw?.trim();
	if (!trimmed) {
		throw new Error(`Missing required environment variable ${name}.`);
	}

	let parsed: URL;
	try {
		parsed = new URL(trimmed);
	} catch {
		throw new Error(`Invalid ${name}: expected an absolute http(s) URL.`);
	}

	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
		throw new Error(`Invalid ${name}: only http and https URLs are supported.`);
	}
	if (parsed.username.length > 0 || parsed.password.length > 0) {
		throw new Error(`Invalid ${name}: credentials are not allowed in public URLs.`);
	}

	return parsed.toString().replace(TRAILING_SLASH_PATTERN, '');
}

/**
 * Reads public env values through static property accesses so Next can inline
 * them into client bundles if this module is ever imported by a client component.
 * Passing the whole `process.env` object prevents that replacement and crashes
 * hydration because the browser has no env values.
 */
function readPublicSiteEnv(): SiteConfigEnv {
	return {
		NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
		NEXT_PUBLIC_WEB_APP_URL: process.env.NEXT_PUBLIC_WEB_APP_URL,
		NEXT_PUBLIC_API_DOCS_URL: process.env.NEXT_PUBLIC_API_DOCS_URL,
	};
}

/**
 * Reads all public site links from environment values so changing the server
 * URLs only requires updating .env and rebuilding the static export.
 */
export function resolveSiteConfig(env: SiteConfigEnv = readPublicSiteEnv()): SiteConfig {
	return {
		siteUrl: resolveRequiredHttpUrl('NEXT_PUBLIC_SITE_URL', env.NEXT_PUBLIC_SITE_URL),
		webAppUrl: resolveRequiredHttpUrl('NEXT_PUBLIC_WEB_APP_URL', env.NEXT_PUBLIC_WEB_APP_URL),
		apiDocsUrl: resolveRequiredHttpUrl(
			'NEXT_PUBLIC_API_DOCS_URL',
			env.NEXT_PUBLIC_API_DOCS_URL,
		),
	};
}

export const siteConfig = resolveSiteConfig();
