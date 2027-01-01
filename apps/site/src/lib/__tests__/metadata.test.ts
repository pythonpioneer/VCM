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

async function loadMetadataModule() {
	return import('@/lib/metadata');
}

describe('buildPageMetadata', () => {
	it('builds complete metadata for the homepage', async () => {
		const { buildPageMetadata } = await loadMetadataModule();
		const metadata = buildPageMetadata({
			title: 'VCM - Vehicle Custody Management',
			description: 'Site description',
			path: '/',
		});

		expect(metadata.title).toEqual({ absolute: 'VCM - Vehicle Custody Management' });
		expect(metadata.description).toBe('Site description');
		expect(metadata.alternates).toEqual({ canonical: '/' });
		expect(metadata.openGraph).toMatchObject({
			type: 'website',
			title: 'VCM - Vehicle Custody Management',
			description: 'Site description',
			url: '/',
			siteName: 'VCM',
			images: [
				{
					url: '/og-image.png',
					width: 1200,
					height: 630,
					alt: 'VCM - Vehicle Custody Management',
				},
			],
		});
		expect(metadata.twitter).toEqual({
			card: 'summary_large_image',
			title: 'VCM - Vehicle Custody Management',
			description: 'Site description',
			images: ['/og-image.png'],
		});
	});

	it('builds route-specific canonical, Open Graph, and Twitter metadata', async () => {
		const { buildPageMetadata } = await loadMetadataModule();
		const metadata = buildPageMetadata({
			title: 'Engineering notes',
			description: 'Notes on building VCM',
			path: '/articles',
		});

		expect(metadata.title).toBe('Engineering notes');
		expect(metadata.alternates).toEqual({ canonical: '/articles' });
		expect(metadata.openGraph).toMatchObject({
			type: 'website',
			title: 'Engineering notes | VCM',
			description: 'Notes on building VCM',
			url: '/articles',
			siteName: 'VCM',
		});
		expect(metadata.openGraph).toHaveProperty('images');
		expect(metadata.twitter).toEqual({
			card: 'summary_large_image',
			title: 'Engineering notes | VCM',
			description: 'Notes on building VCM',
			images: ['/og-image.png'],
		});
	});

	it('builds article metadata with publication details', async () => {
		const { buildPageMetadata } = await loadMetadataModule();
		const metadata = buildPageMetadata({
			title: 'Why custody lives on the server',
			description: 'Article summary',
			path: '/articles/server-side-vehicle-custody',
			type: 'article',
			publishedTime: '2026-12-27',
			section: 'Architecture',
		});

		expect(metadata.title).toBe('Why custody lives on the server');
		expect(metadata.alternates).toEqual({
			canonical: '/articles/server-side-vehicle-custody',
		});
		expect(metadata.openGraph).toMatchObject({
			type: 'article',
			title: 'Why custody lives on the server | VCM',
			description: 'Article summary',
			url: '/articles/server-side-vehicle-custody',
			siteName: 'VCM',
			publishedTime: '2026-12-27',
			section: 'Architecture',
			images: [
				{
					url: '/og-image.png',
					width: 1200,
					height: 630,
					alt: 'VCM - Vehicle Custody Management',
				},
			],
		});
		expect(metadata.twitter).toEqual({
			card: 'summary_large_image',
			title: 'Why custody lives on the server | VCM',
			description: 'Article summary',
			images: ['/og-image.png'],
		});
	});
});
