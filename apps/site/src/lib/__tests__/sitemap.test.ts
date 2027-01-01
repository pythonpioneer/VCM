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

describe('sitemap', () => {
	it('includes static, architecture, and article routes exactly once', async () => {
		const [{ default: sitemap }, { getArchitecturePages }, { getArticles }] = await Promise.all(
			[
				import('@/app/sitemap'),
				import('@/content/architecture'),
				import('@/content/articles'),
			],
		);

		const entries = sitemap();
		const urls = entries.map((entry) => entry.url);
		expect(new Set(urls).size).toBe(urls.length);
		expect(urls.every((url) => url.startsWith('https://site.test'))).toBe(true);

		expect(urls).toContain('https://site.test/');
		expect(urls).toContain('https://site.test/articles');
		expect(urls).toContain('https://site.test/download');

		for (const page of getArchitecturePages()) {
			expect(urls).toContain(`https://site.test${page.path}`);
		}
		for (const article of getArticles()) {
			expect(urls).toContain(`https://site.test/articles/${article.slug}`);
		}
	});
});
