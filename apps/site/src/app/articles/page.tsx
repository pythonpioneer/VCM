import type { Metadata } from 'next';
import Link from 'next/link';

import { ArrowRightIcon } from '@/components/icons';
import { getArticles } from '@/content/articles';
import { formatDate } from '@/lib/format-date';
import { buildPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = buildPageMetadata({
	title: 'Engineering notes',
	description:
		'First-person notes on server-side vehicle custody, transactional invariants, QR security, append-only history, and transfer expiry.',
	path: '/articles',
});

export default function ArticlesPage() {
	const articles = getArticles();

	return (
		<div className="page-container py-16 sm:py-24">
			<header className="max-w-2xl">
				<p className="eyebrow">Engineering notes</p>
				<h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
					Notes from building VCM
				</h1>
				<p className="mt-6 text-base leading-8 text-muted">
					I wrote these notes to explain the backend decisions behind VCM: why custody
					lives on the server, how the database protects it, and what I would expect from
					any system that tracks vehicles between locations.
				</p>
			</header>

			<div className="mt-14 grid gap-7 md:grid-cols-2">
				{articles.map((article) => (
					<article key={article.slug} className="card flex flex-col p-8">
						<div className="flex flex-wrap items-center gap-3 text-xs text-muted">
							<span className="rounded-full bg-brand-tint px-3 py-1 font-semibold text-brand-text">
								{article.section}
							</span>
							<time dateTime={article.publishedAt}>
								{formatDate(article.publishedAt)}
							</time>
							<span>{article.readingMinutes} min read</span>
						</div>
						<h2 className="mt-5 font-display text-xl font-semibold leading-snug text-ink">
							<Link
								href={`/articles/${article.slug}`}
								className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
							>
								{article.title}
							</Link>
						</h2>
						<p className="mt-4 flex-1 text-sm leading-7 text-muted">
							{article.summary}
						</p>
						<Link
							href={`/articles/${article.slug}`}
							className="btn-link mt-7 self-start"
						>
							Read note
							<ArrowRightIcon className="h-4 w-4" />
						</Link>
					</article>
				))}
			</div>
		</div>
	);
}
