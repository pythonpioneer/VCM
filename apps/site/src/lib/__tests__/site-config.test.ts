import { describe, expect, it } from 'vitest';

import {
	DEFAULT_API_DOCS_URL,
	DEFAULT_SITE_URL,
	DEFAULT_WEB_APP_URL,
	resolveHttpUrl,
	siteConfig,
} from '@/lib/site-config';

describe('resolveHttpUrl', () => {
	it('accepts absolute HTTP and HTTPS URLs and trims whitespace', () => {
		expect(resolveHttpUrl('https://example.com', 'http://fallback.test')).toBe(
			'https://example.com',
		);
		expect(resolveHttpUrl('  https://example.com/docs/  ', 'http://fallback.test')).toBe(
			'https://example.com/docs',
		);
		expect(resolveHttpUrl('http://localhost:3001', 'http://fallback.test')).toBe(
			'http://localhost:3001',
		);
	});

	it('falls back for missing, malformed, non-HTTP, and credential-bearing URLs', () => {
		for (const value of [
			undefined,
			'',
			'   ',
			'not-a-url',
			'javascript:alert(1)',
			'ftp://example.com/app',
			// biome-ignore lint/security/noSecrets: invalid URL input used to verify credential rejection.
			'https://user:pass@example.com/app',
		]) {
			expect(resolveHttpUrl(value, 'http://fallback.test')).toBe('http://fallback.test');
		}
	});
});

describe('siteConfig', () => {
	it('always exposes absolute HTTP(S) links', () => {
		for (const value of [siteConfig.siteUrl, siteConfig.webAppUrl, siteConfig.apiDocsUrl]) {
			expect(() => new URL(value)).not.toThrow();
			expect(value.startsWith('http://') || value.startsWith('https://')).toBe(true);
		}
	});

	it('falls back to local development links when env is unset', () => {
		const original = {
			site: process.env.NEXT_PUBLIC_SITE_URL,
			web: process.env.NEXT_PUBLIC_WEB_APP_URL,
			docs: process.env.NEXT_PUBLIC_API_DOCS_URL,
		};
		delete process.env.NEXT_PUBLIC_SITE_URL;
		delete process.env.NEXT_PUBLIC_WEB_APP_URL;
		delete process.env.NEXT_PUBLIC_API_DOCS_URL;

		try {
			expect(resolveHttpUrl(process.env.NEXT_PUBLIC_SITE_URL, DEFAULT_SITE_URL)).toBe(
				DEFAULT_SITE_URL,
			);
			expect(resolveHttpUrl(process.env.NEXT_PUBLIC_WEB_APP_URL, DEFAULT_WEB_APP_URL)).toBe(
				DEFAULT_WEB_APP_URL,
			);
			expect(resolveHttpUrl(process.env.NEXT_PUBLIC_API_DOCS_URL, DEFAULT_API_DOCS_URL)).toBe(
				DEFAULT_API_DOCS_URL,
			);
		} finally {
			if (original.site === undefined) {
				delete process.env.NEXT_PUBLIC_SITE_URL;
			} else {
				process.env.NEXT_PUBLIC_SITE_URL = original.site;
			}
			if (original.web === undefined) {
				delete process.env.NEXT_PUBLIC_WEB_APP_URL;
			} else {
				process.env.NEXT_PUBLIC_WEB_APP_URL = original.web;
			}
			if (original.docs === undefined) {
				delete process.env.NEXT_PUBLIC_API_DOCS_URL;
			} else {
				process.env.NEXT_PUBLIC_API_DOCS_URL = original.docs;
			}
		}
	});
});
