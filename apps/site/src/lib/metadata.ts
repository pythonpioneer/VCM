import type { Metadata } from 'next';

import { siteName, siteTitle } from '@/lib/site-config';

const OG_IMAGE = {
	url: '/og-image.png',
	width: 1200,
	height: 630,
	alt: siteTitle,
} as const;

interface PageMetadataOptions {
	title: string;
	description: string;
	path: string;
	type?: 'website' | 'article';
	publishedTime?: string;
	section?: string;
}

/**
 * Builds canonical, Open Graph, and Twitter metadata together. App Router
 * replaces nested metadata objects instead of deep-merging them, so leaving
 * any of these fields to the layout silently produces wrong social cards.
 */
export function buildPageMetadata({
	title,
	description,
	path,
	type = 'website',
	publishedTime,
	section,
}: PageMetadataOptions): Metadata {
	const isHome = path === '/';
	const socialTitle = isHome ? siteTitle : `${title} | ${siteName}`;

	const openGraph: Metadata['openGraph'] =
		type === 'article'
			? {
					type: 'article',
					title: socialTitle,
					description,
					url: path,
					siteName,
					publishedTime,
					section,
					images: [OG_IMAGE],
				}
			: {
					type: 'website',
					title: socialTitle,
					description,
					url: path,
					siteName,
					images: [OG_IMAGE],
				};

	return {
		title: isHome ? { absolute: siteTitle } : title,
		description,
		alternates: {
			canonical: path,
		},
		openGraph,
		twitter: {
			card: 'summary_large_image',
			title: socialTitle,
			description,
			images: [OG_IMAGE.url],
		},
	};
}
