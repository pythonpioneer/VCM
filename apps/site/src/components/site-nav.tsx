'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType } from 'react';
import { useEffect, useState } from 'react';

import {
	ArticleIcon,
	BookIcon,
	DownloadIcon,
	ExternalLinkIcon,
	HomeIcon,
	type IconProps,
} from '@/components/icons';
import { ThemeToggle } from '@/components/theme-toggle';

type IconComponent = ComponentType<IconProps>;

interface NavigationItem {
	href: string;
	label: string;
	icon: IconComponent;
	external?: boolean;
}

function getNavigation(apiDocsUrl: string): ReadonlyArray<NavigationItem> {
	return [
		{ href: '/', label: 'Home', icon: HomeIcon },
		{ href: '/articles', label: 'Articles', icon: ArticleIcon },
		{ href: apiDocsUrl, label: 'API docs', icon: BookIcon, external: true },
		{ href: '/download', label: 'Download', icon: DownloadIcon },
	];
}

function isActive(pathname: string, href: string, external = false): boolean {
	if (external) {
		return false;
	}
	if (href === '/') {
		return pathname === '/';
	}
	return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteNav({
	variant,
	apiDocsUrl,
}: {
	variant: 'desktop' | 'mobile';
	apiDocsUrl: string;
}) {
	const pathname = usePathname();
	const [open, setOpen] = useState(false);
	const navigation = getNavigation(apiDocsUrl);

	// Close the drawer when navigation happens outside the menu links, e.g. browser back.
	// biome-ignore lint/correctness/useExhaustiveDependencies: pathname is the trigger for this side effect
	useEffect(() => {
		setOpen(false);
	}, [pathname]);

	useEffect(() => {
		if (!open) {
			return;
		}
		function onKeyDown(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				setOpen(false);
			}
		}
		globalThis.addEventListener('keydown', onKeyDown);
		return () => globalThis.removeEventListener('keydown', onKeyDown);
	}, [open]);

	if (variant === 'mobile') {
		return (
			<div className="md:hidden">
				<button
					type="button"
					onClick={() => setOpen((value) => !value)}
					aria-label={open ? 'Close menu' : 'Open menu'}
					aria-expanded={open}
					aria-controls="mobile-site-menu"
					className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
				>
					{open ? <CloseIcon /> : <MenuIcon />}
				</button>

				{open && (
					<div
						id="mobile-site-menu"
						className="absolute top-[calc(100%+1px)] right-0 left-0 border-b border-line bg-surface p-4 shadow-lg"
					>
						<nav aria-label="Mobile primary">
							<ul className="space-y-1">
								{navigation.map((item) => {
									const active = isActive(pathname, item.href, item.external);
									const ItemIcon = item.icon;
									const className = `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
										active
											? 'bg-brand-tint text-brand'
											: 'text-ink-light hover:bg-tertiary hover:text-ink'
									}`;

									if (item.external) {
										return (
											<li key={item.href}>
												<a
													href={item.href}
													target="_blank"
													rel="noopener noreferrer"
													onClick={() => setOpen(false)}
													className={className}
												>
													<ItemIcon className="h-4 w-4" />
													<span className="flex-1">{item.label}</span>
													<ExternalLinkIcon className="h-4 w-4" />
												</a>
											</li>
										);
									}

									return (
										<li key={item.href}>
											<Link
												href={item.href}
												aria-current={active ? 'page' : undefined}
												onClick={() => setOpen(false)}
												className={className}
											>
												<ItemIcon className="h-4 w-4" />
												{item.label}
											</Link>
										</li>
									);
								})}
							</ul>
						</nav>
						<div className="mt-3 border-t border-line pt-3">
							<ThemeToggle variant="mobile" />
						</div>
					</div>
				)}
			</div>
		);
	}

	return (
		<div className="hidden items-center gap-3 md:flex">
			<nav aria-label="Primary">
				<ul className="flex items-center gap-1">
					{navigation.map((item) => {
						const active = isActive(pathname, item.href, item.external);
						const className = `inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
							active
								? 'bg-brand-tint text-brand'
								: 'text-ink-light hover:bg-tertiary hover:text-ink'
						}`;

						if (item.external) {
							return (
								<li key={item.href}>
									<a
										href={item.href}
										target="_blank"
										rel="noopener noreferrer"
										className={className}
									>
										{item.label}
										<ExternalLinkIcon className="h-3.5 w-3.5" />
									</a>
								</li>
							);
						}

						return (
							<li key={item.href}>
								<Link
									href={item.href}
									aria-current={active ? 'page' : undefined}
									className={className}
								>
									{item.label}
								</Link>
							</li>
						);
					})}
				</ul>
			</nav>
			<ThemeToggle variant="desktop" />
		</div>
	);
}

function MenuIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className="h-5 w-5"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
		>
			<path d="M4 7h16M4 12h16M4 17h16" />
		</svg>
	);
}

function CloseIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className="h-5 w-5"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
		>
			<path d="M6 6l12 12M18 6 6 18" />
		</svg>
	);
}
