import type { MetadataRoute } from 'next';

import { getArchitecturePages } from '@/content/architecture';
import { getArticles } from '@/content/articles';
import { siteConfig } from '@/lib/site-config';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
	const staticRoutes: MetadataRoute.Sitemap = [
		{
			url: `${siteConfig.siteUrl}/`,
			changeFrequency: 'monthly',
			priority: 1,
		},
		{
			url: `${siteConfig.siteUrl}/articles`,
			changeFrequency: 'weekly',
			priority: 0.8,
		},
		{
			url: `${siteConfig.siteUrl}/download`,
			changeFrequency: 'monthly',
			priority: 0.8,
		},
	];

	const architectureRoutes: MetadataRoute.Sitemap = getArchitecturePages().map((page) => ({
		url: `${siteConfig.siteUrl}${page.path}`,
		changeFrequency: 'monthly',
		priority: page.slug === 'overview' ? 0.8 : 0.7,
	}));

	const articleRoutes: MetadataRoute.Sitemap = getArticles().map((article) => ({
		url: `${siteConfig.siteUrl}/articles/${article.slug}`,
		lastModified: article.publishedAt,
		changeFrequency: 'monthly',
		priority: 0.6,
	}));

	return [...staticRoutes, ...architectureRoutes, ...articleRoutes];
}
