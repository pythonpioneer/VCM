import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
	vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://site.test');
	vi.stubEnv('NEXT_PUBLIC_WEB_APP_URL', 'https://web.test');
	vi.stubEnv('NEXT_PUBLIC_API_DOCS_URL', 'https://api.test/docs');
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetModules();
});

async function loadSiteConfigModule() {
	return import('@/lib/site-config');
}

describe('resolveRequiredHttpUrl', () => {
	it('accepts absolute HTTP and HTTPS URLs and trims whitespace and trailing slashes', async () => {
		const { resolveRequiredHttpUrl } = await loadSiteConfigModule();

		expect(resolveRequiredHttpUrl('NEXT_PUBLIC_SITE_URL', 'https://example.com')).toBe(
			'https://example.com',
		);
		expect(
			resolveRequiredHttpUrl('NEXT_PUBLIC_API_DOCS_URL', '  https://example.com/docs///  '),
		).toBe('https://example.com/docs');
		expect(resolveRequiredHttpUrl('NEXT_PUBLIC_WEB_APP_URL', 'http://localhost:3001')).toBe(
			'http://localhost:3001',
		);
	});

	it('rejects missing, malformed, non-HTTP, and credential-bearing URLs', async () => {
		const { resolveRequiredHttpUrl } = await loadSiteConfigModule();

		for (const missing of [undefined, '', '   ']) {
			expect(() => resolveRequiredHttpUrl('NEXT_PUBLIC_SITE_URL', missing)).toThrow(
				'Missing required environment variable NEXT_PUBLIC_SITE_URL.',
			);
		}
		for (const invalid of [
			'not-a-url',
			'javascript:alert(1)',
			'ftp://example.com/app',
			'https://user:pass@example.com/app',
		]) {
			expect(() => resolveRequiredHttpUrl('NEXT_PUBLIC_SITE_URL', invalid)).toThrow(
				'Invalid NEXT_PUBLIC_SITE_URL',
			);
		}
	});
});

describe('resolveSiteConfig', () => {
	it('reads all public URLs from the environment', async () => {
		const { resolveSiteConfig } = await loadSiteConfigModule();

		expect(
			resolveSiteConfig({
				NEXT_PUBLIC_SITE_URL: 'https://vcm.example.com/',
				NEXT_PUBLIC_WEB_APP_URL: ' https://app.vcm.example.com/// ',
				NEXT_PUBLIC_API_DOCS_URL: 'https://api.vcm.example.com/docs/',
			}),
		).toEqual({
			siteUrl: 'https://vcm.example.com',
			webAppUrl: 'https://app.vcm.example.com',
			apiDocsUrl: 'https://api.vcm.example.com/docs',
		});
	});

	it('fails fast when any required URL is missing or invalid', async () => {
		const { resolveSiteConfig } = await loadSiteConfigModule();

		expect(() => resolveSiteConfig({})).toThrow(
			'Missing required environment variable NEXT_PUBLIC_SITE_URL.',
		);
		expect(() =>
			resolveSiteConfig({
				NEXT_PUBLIC_SITE_URL: 'javascript:alert(1)',
				NEXT_PUBLIC_WEB_APP_URL: 'not-a-url',
				NEXT_PUBLIC_API_DOCS_URL: 'ftp://example.com/docs',
			}),
		).toThrow('Invalid NEXT_PUBLIC_SITE_URL');
	});
});

describe('siteConfig', () => {
	it('resolves public URLs from process.env at module load', async () => {
		const { siteConfig } = await loadSiteConfigModule();

		expect(siteConfig).toEqual({
			siteUrl: 'https://site.test',
			webAppUrl: 'https://web.test',
			apiDocsUrl: 'https://api.test/docs',
		});
	});

	it('exposes the repository link', async () => {
		const { githubUrl } = await loadSiteConfigModule();

		expect(githubUrl).toBe('https://github.com/pythonpioneer/VCM');
	});
});
