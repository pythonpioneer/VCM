import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getArticleBySlug, getArticles } from '@/content/articles';

interface ArticlePageProps {
	params: Promise<{ slug: string }>;
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'long',
	timeZone: 'UTC',
});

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
	return {
		title: article.title,
		description: article.summary,
	};
}

export default async function ArticlePage({ params }: ArticlePageProps) {
	const { slug } = await params;
	const article = getArticleBySlug(slug);
	if (!article) {
		notFound();
	}

	return (
		<div className="mx-auto w-full max-w-[1384px] px-6 py-12 sm:py-16 lg:px-10">
			<article className="mx-auto max-w-3xl">
				<header>
					<div className="flex flex-wrap items-center gap-3 text-xs text-muted">
						<span className="rounded-full bg-brand-tint px-2.5 py-1 font-semibold text-brand">
							{article.section}
						</span>
						<time dateTime={article.publishedAt}>
							{dateFormatter.format(new Date(article.publishedAt))}
						</time>
						<span>{article.readingMinutes} min read</span>
					</div>
					<h1 className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
						{article.title}
					</h1>
					<p className="mt-4 text-base leading-7 text-muted">{article.summary}</p>
				</header>

				<div className="mt-10 space-y-10 border-t border-line pt-10">
					{article.sections.map((section) => (
						<section key={section.heading}>
							<h2 className="font-display text-xl font-semibold text-ink">
								{section.heading}
							</h2>
							<div className="mt-3 space-y-3 text-sm leading-7 text-ink-light">
								{section.paragraphs.map((paragraph) => (
									<p key={paragraph}>{paragraph}</p>
								))}
							</div>
						</section>
					))}
				</div>

				<footer className="mt-12 border-t border-line pt-6">
					<Link
						href="/articles"
						className="rounded-full text-sm font-semibold text-link underline-offset-4 transition-colors hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
					>
						Back to articles
					</Link>
				</footer>
			</article>
		</div>
	);
}
