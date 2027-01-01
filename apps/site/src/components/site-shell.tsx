import Link from 'next/link';
import type { ReactNode } from 'react';

import { ExternalLink } from '@/components/external-link';
import { DownloadIcon, GitHubIcon } from '@/components/icons';
import { SiteNav } from '@/components/site-nav';
import { githubUrl, siteConfig } from '@/lib/site-config';

const footerLinks = [
	{ href: '/architecture', label: 'Architecture' },
	{ href: '/articles', label: 'Engineering notes' },
	{ href: '/download', label: 'Get the app' },
] as const;

export function SiteShell({ children }: { children: ReactNode }) {
	return (
		<>
			<a
				href="#main-content"
				className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
			>
				Skip to main content
			</a>
			<div className="flex min-h-screen flex-col bg-surface">
				<header className="sticky top-0 z-30 border-b border-line/80 bg-surface/90 backdrop-blur-xl">
					<div className="page-container relative flex h-[72px] items-center justify-between gap-4">
						<Link
							href="/"
							className="flex items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
						>
							<span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand font-display text-base font-bold tracking-tight text-white">
								V
							</span>
							<span className="flex flex-col leading-tight">
								<span className="font-display text-lg font-semibold tracking-tight text-ink">
									VCM
								</span>
								<span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-muted sm:block">
									Vehicle custody
								</span>
							</span>
						</Link>

						<div className="flex items-center gap-2">
							<SiteNav variant="desktop" apiDocsUrl={siteConfig.apiDocsUrl} />
							<Link
								href="/download"
								className="btn-primary ml-1 hidden px-4 lg:inline-flex"
							>
								<DownloadIcon className="h-4 w-4" />
								Get the app
							</Link>
							<SiteNav variant="mobile" apiDocsUrl={siteConfig.apiDocsUrl} />
						</div>
					</div>
				</header>

				<main id="main-content" className="flex-1">
					{children}
				</main>

				<footer className="border-t border-line bg-surface-soft">
					<div className="page-container py-14">
						<div className="grid gap-10 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
							<div className="max-w-sm">
								<div className="flex items-center gap-3">
									<span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand font-display text-sm font-bold text-white">
										V
									</span>
									<span className="font-display text-base font-semibold text-ink">
										VCM
									</span>
								</div>
								<p className="mt-4 text-sm leading-6 text-muted">
									QR-verified vehicle custody, server-side location tracking, and
									an append-only movement history.
								</p>
							</div>

							<nav aria-label="Site">
								<p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
									Site
								</p>
								<ul className="mt-4 space-y-3 text-sm">
									{footerLinks.map((link) => (
										<li key={link.href}>
											<Link
												href={link.href}
												className="text-ink-light transition-colors hover:text-brand-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
											>
												{link.label}
											</Link>
										</li>
									))}
								</ul>
							</nav>

							<nav aria-label="Applications">
								<p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
									Applications
								</p>
								<ul className="mt-4 space-y-3 text-sm">
									<li>
										<ExternalLink
											href={siteConfig.webAppUrl}
											className="inline-flex items-center gap-1.5 text-ink-light transition-colors hover:text-brand-text"
										>
											Web app
										</ExternalLink>
									</li>
									<li>
										<ExternalLink
											href={siteConfig.apiDocsUrl}
											className="inline-flex items-center gap-1.5 text-ink-light transition-colors hover:text-brand-text"
										>
											API docs
										</ExternalLink>
									</li>
									<li>
										<Link
											href="/download"
											className="text-ink-light transition-colors hover:text-brand-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
										>
											Android app
										</Link>
									</li>
									<li>
										<ExternalLink
											href={githubUrl}
											showIcon={false}
											className="inline-flex items-center gap-1.5 text-ink-light transition-colors hover:text-brand-text focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
										>
											<GitHubIcon className="h-4 w-4" />
											GitHub
										</ExternalLink>
									</li>
								</ul>
							</nav>
						</div>

						<div className="mt-12 border-t border-line pt-6 text-xs leading-5 text-muted">
							<p>
								Independent MVP prototype. Not an official Vutto or Fitstok Trading
								product. Every employee, location, vehicle, and record shown is
								fictional.
							</p>
						</div>
					</div>
				</footer>
			</div>
		</>
	);
}
