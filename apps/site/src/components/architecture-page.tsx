import Link from 'next/link';

import { DocumentBlocks } from '@/components/document-blocks';
import { ArrowRightIcon } from '@/components/icons';
import {
	type ArchitecturePage,
	getArchitectureNeighbors,
	getArchitecturePages,
} from '@/content/architecture';
import { toHeadingId } from '@/lib/content';

/**
 * Shared layout for every architecture page. Keeps navigation, table of
 * contents anchors, and previous/next links consistent across the section.
 */
export function ArchitecturePageView({ page }: { page: ArchitecturePage }) {
	const pages = getArchitecturePages();
	const { previous, next } = getArchitectureNeighbors(page.slug);
	const isOverview = page.slug === 'overview';

	return (
		<div className="page-container py-14 sm:py-20">
			<div className="mx-auto max-w-6xl">
				<nav aria-label="Breadcrumb" className="text-xs text-muted">
					<ol className="flex flex-wrap items-center gap-2">
						<li>
							<Link
								href="/"
								className="rounded-sm hover:text-brand-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
							>
								Home
							</Link>
						</li>
						<li aria-hidden="true">/</li>
						<li>
							{isOverview ? (
								<span aria-current="page" className="text-ink-light">
									Architecture
								</span>
							) : (
								<Link
									href="/architecture"
									className="rounded-sm hover:text-brand-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
								>
									Architecture
								</Link>
							)}
						</li>
						{isOverview ? null : (
							<>
								<li aria-hidden="true">/</li>
								<li>
									<span aria-current="page" className="text-ink-light">
										{page.navLabel}
									</span>
								</li>
							</>
						)}
					</ol>
				</nav>

				<header className="mt-6 max-w-3xl">
					<p className="eyebrow">Architecture reference</p>
					<h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
						{page.title}
					</h1>
					<p className="mt-5 text-base leading-8 text-muted sm:text-lg">
						{page.description}
					</p>
					<p className="mt-4 text-xs font-medium text-muted">
						{page.readingMinutes} min read
					</p>
				</header>

				<nav
					aria-label="Architecture pages"
					className="mt-10 flex flex-wrap gap-2 border-y border-line py-4"
				>
					{pages.map((item) => {
						const active = item.slug === page.slug;
						return (
							<Link
								key={item.slug}
								href={item.path}
								aria-current={active ? 'page' : undefined}
								className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
									active
										? 'bg-brand-tint text-brand-text'
										: 'text-ink-light hover:bg-tertiary hover:text-ink'
								}`}
							>
								{item.navLabel}
							</Link>
						);
					})}
				</nav>

				<div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,200px)_minmax(0,1fr)] lg:gap-14">
					<aside className="hidden lg:block">
						<nav aria-label="On this page" className="sticky top-28">
							<p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
								On this page
							</p>
							<ul className="mt-3 space-y-2 border-l border-line pl-3">
								{page.sections.map((section) => (
									<li key={section.heading}>
										<a
											href={`#${toHeadingId(section.heading)}`}
											className="block rounded-sm text-sm leading-6 text-ink-light transition-colors hover:text-brand-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
										>
											{section.heading}
										</a>
									</li>
								))}
							</ul>
						</nav>
					</aside>

					<div className="min-w-0 space-y-12">
						{page.sections.map((section) => {
							const headingId = toHeadingId(section.heading);
							return (
								<section key={section.heading} aria-labelledby={headingId}>
									<h2
										id={headingId}
										className="scroll-mt-28 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
									>
										{section.heading}
									</h2>
									<div className="mt-5 space-y-6">
										<DocumentBlocks blocks={section.blocks} />
									</div>
								</section>
							);
						})}
					</div>
				</div>

				<footer className="mt-16 border-t border-line pt-8">
					<nav aria-label="Architecture pagination" className="grid gap-4 sm:grid-cols-2">
						{previous ? (
							<Link
								href={previous.path}
								className="card flex flex-col p-5 transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
							>
								<span className="text-xs font-medium text-muted">Previous</span>
								<span className="mt-1 font-display text-base font-semibold text-ink">
									{previous.navLabel}
								</span>
							</Link>
						) : (
							<span />
						)}
						{next ? (
							<Link
								href={next.path}
								className="card flex flex-col p-5 transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:items-end sm:text-right"
							>
								<span className="text-xs font-medium text-muted">Next</span>
								<span className="mt-1 inline-flex items-center gap-2 font-display text-base font-semibold text-ink">
									{next.navLabel}
									<ArrowRightIcon className="h-4 w-4 text-brand-text" />
								</span>
							</Link>
						) : null}
					</nav>
				</footer>
			</div>
		</div>
	);
}
