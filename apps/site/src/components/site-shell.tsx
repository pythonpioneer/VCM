import Link from 'next/link';
import type { ReactNode } from 'react';

import { DownloadIcon } from '@/components/icons';
import { SiteNav } from '@/components/site-nav';

const footerLinks = [
	{ href: '/docs', label: 'Documentation' },
	{ href: '/articles', label: 'Articles' },
	{ href: '/download', label: 'Download' },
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
				<header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
					<div className="mx-auto flex h-[72px] w-full max-w-[1384px] items-center justify-between gap-4 px-6 lg:px-10">
						<Link
							href="/"
							className="flex items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
						>
							<span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-sm font-bold tracking-tight text-white">
								V
							</span>
							<span className="flex flex-col leading-tight">
								<span className="font-display text-lg font-semibold tracking-tight text-ink">
									VCM
								</span>
								<span className="hidden text-[11px] font-medium uppercase tracking-[0.16em] text-muted sm:block">
									Vehicle custody
								</span>
							</span>
						</Link>

						<div className="flex items-center gap-2">
							<SiteNav variant="desktop" />
							<Link
								href="/download"
								className="btn-primary ml-2 hidden sm:inline-flex"
							>
								<DownloadIcon className="h-4 w-4" />
								Download app
							</Link>
						</div>
					</div>
				</header>

				<main id="main-content" className="flex-1 pb-20 md:pb-0">
					{children}
				</main>

				<footer className="border-t border-line bg-surface-soft pb-20 md:pb-0">
					<div className="mx-auto flex w-full max-w-[1384px] flex-col gap-6 px-6 py-10 lg:px-10">
						<div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
							<div className="max-w-md">
								<p className="font-display text-base font-semibold text-ink">VCM</p>
								<p className="mt-2 text-sm leading-6 text-muted">
									QR-verified vehicle custody, movement history, and lifecycle
									management for vehicle operations teams.
								</p>
							</div>
							<nav aria-label="Footer">
								<ul className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
									{footerLinks.map((link) => (
										<li key={link.href}>
											<Link
												href={link.href}
												className="rounded-full text-ink-light transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
											>
												{link.label}
											</Link>
										</li>
									))}
								</ul>
							</nav>
						</div>
						<div className="border-t border-line pt-6 text-xs leading-5 text-muted">
							<p>
								Independent MVP prototype. Not an official Vutto or Fitstok Trading
								product. All employees, locations, and vehicles shown are fictional.
							</p>
						</div>
					</div>
				</footer>

				<SiteNav variant="mobile" />
			</div>
		</>
	);
}
