import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { DocumentBlocks } from '@/components/document-blocks';
import { ExternalLink } from '@/components/external-link';
import { ArrowRightIcon, CheckIcon } from '@/components/icons';
import { getArticleBySlug, getArticles } from '@/content/articles';
import { toHeadingId } from '@/lib/content';
import { formatDate } from '@/lib/format-date';
import { serializeJsonLd } from '@/lib/json-ld';
import { buildPageMetadata } from '@/lib/metadata';
import { siteConfig } from '@/lib/site-config';

interface ArticlePageProps {
	params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
	return getArticles().map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
	const { slug } = await params;
	const article = getArticleBySlug(slug);
	if (!article) {
		return { title: 'Article not found' };
	}
	return buildPageMetadata({
		title: article.title,
		description: article.summary,
		path: `/articles/${article.slug}`,
		type: 'article',
		publishedTime: article.publishedAt,
		section: article.section,
	});
}

export default async function ArticlePage({ params }: ArticlePageProps) {
	const { slug } = await params;
	const article = getArticleBySlug(slug);
	if (!article) {
		notFound();
	}

	const jsonLd = {
		'@context': 'https://schema.org',
		'@type': 'BlogPosting',
		headline: article.title,
		description: article.summary,
		datePublished: article.publishedAt,
		dateModified: article.publishedAt,
		inLanguage: 'en',
		image: [`${siteConfig.siteUrl}/og-image.png`],
		mainEntityOfPage: `${siteConfig.siteUrl}/articles/${article.slug}`,
		publisher: {
			'@type': 'Organization',
			name: 'VCM',
		},
	};

	return (
		<div className="page-container py-16 sm:py-24">
			<article className="mx-auto max-w-3xl">
				<script
					type="application/ld+json"
					// biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD generated from trusted content
					dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
				/>

				<header>
					<div className="flex flex-wrap items-center gap-3 text-xs text-muted">
						<span className="rounded-full bg-brand-tint px-3 py-1 font-semibold text-brand-text">
							{article.section}
						</span>
						<time dateTime={article.publishedAt}>
							{formatDate(article.publishedAt)}
						</time>
						<span>{article.readingMinutes} min read</span>
					</div>
					<h1 className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
						{article.title}
					</h1>
					<p className="mt-6 text-lg leading-8 text-muted">{article.summary}</p>
				</header>

				<aside className="mt-10 rounded-[20px] border border-line bg-surface-soft p-6 sm:p-7">
					<p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand-text">
						Key takeaways
					</p>
					<ul className="mt-4 space-y-3">
						{article.takeaways.map((takeaway) => (
							<li
								key={takeaway}
								className="flex items-start gap-3 text-sm leading-6 text-ink-light"
							>
								<span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint text-ink">
									<CheckIcon className="h-3.5 w-3.5" />
								</span>
								{takeaway}
							</li>
						))}
					</ul>
				</aside>

				<div className="mt-14 space-y-12">
					{article.sections.map((section) => {
						const headingId = toHeadingId(section.heading);
						return (
							<section key={section.heading} aria-labelledby={headingId}>
								<h2
									id={headingId}
									className="scroll-mt-28 font-display text-2xl font-semibold tracking-tight text-ink"
								>
									{section.heading}
								</h2>
								<div className="mt-4 space-y-6">
									<DocumentBlocks blocks={section.blocks} />
								</div>
							</section>
						);
					})}
				</div>

				<footer className="mt-16 border-t border-line pt-8">
					<div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
						<Link href="/articles" className="btn-link self-start">
							Back to all notes
						</Link>
						<ExternalLink
							href={siteConfig.webAppUrl}
							className="btn-primary self-start"
						>
							Try the web app
							<ArrowRightIcon className="h-4 w-4" />
						</ExternalLink>
					</div>
				</footer>
			</article>
		</div>
	);
}
