import type { Metadata } from 'next';
import Link from 'next/link';

import { getArticles } from '@/content/articles';

export const metadata: Metadata = {
	title: 'Articles',
};

const dateFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'long',
	timeZone: 'UTC',
});

export default function ArticlesPage() {
	const articles = getArticles();

	return (
		<div className="mx-auto w-full max-w-[1384px] space-y-10 px-6 py-12 sm:py-16 lg:px-10">
			<header className="max-w-3xl">
				<p className="eyebrow">Articles</p>
				<h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
					Notes from the field
				</h1>
				<p className="mt-4 text-base leading-7 text-muted">
					Practical writing on vehicle custody, QR operations, and reliable movement
					history.
				</p>
			</header>

			<div className="max-w-4xl space-y-5">
				{articles.map((article) => (
					<article key={article.slug} className="card p-6 sm:p-8">
						<div className="flex flex-wrap items-center gap-3 text-xs text-muted">
							<span className="rounded-full bg-brand-tint px-2.5 py-1 font-semibold text-brand">
								{article.section}
							</span>
							<time dateTime={article.publishedAt}>
								{dateFormatter.format(new Date(article.publishedAt))}
							</time>
							<span>{article.readingMinutes} min read</span>
						</div>
						<h2 className="mt-4 font-display text-xl font-semibold text-ink sm:text-2xl">
							<Link
								href={`/articles/${article.slug}`}
								className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
							>
								{article.title}
							</Link>
						</h2>
						<p className="mt-2 text-sm leading-6 text-muted">{article.summary}</p>
					</article>
				))}
			</div>
		</div>
	);
}
