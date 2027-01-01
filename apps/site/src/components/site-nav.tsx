'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType } from 'react';
import { useEffect, useRef, useState } from 'react';

import {
	ArticleIcon,
	BookIcon,
	DownloadIcon,
	ExternalLinkIcon,
	HomeIcon,
	type IconProps,
	LayersIcon,
} from '@/components/icons';
import { ThemeToggle } from '@/components/theme-toggle';

type IconComponent = ComponentType<IconProps>;

interface NavigationItem {
	href: string;
	label: string;
	icon: IconComponent;
	external?: boolean;
}

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';
const FOCUSABLE_SELECTOR =
	'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getNavigation(apiDocsUrl: string): ReadonlyArray<NavigationItem> {
	return [
		{ href: '/', label: 'Home', icon: HomeIcon },
		{ href: '/architecture', label: 'Architecture', icon: LayersIcon },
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
	const menuButtonRef = useRef<HTMLButtonElement>(null);
	const drawerRef = useRef<HTMLDivElement>(null);
	const lastPathnameRef = useRef(pathname);
	const navigation = getNavigation(apiDocsUrl);

	// Close the drawer on any route change, including browser back/forward.
	useEffect(() => {
		if (lastPathnameRef.current === pathname) {
			return;
		}
		lastPathnameRef.current = pathname;
		setOpen(false);
	}, [pathname]);

	useEffect(() => {
		if (variant !== 'mobile' || !open) {
			return;
		}

		const drawer = drawerRef.current;
		const firstFocusable = drawer?.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
		firstFocusable?.focus();

		// Lock background scrolling while the drawer is open and restore the previous value on close.
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';

		// The drawer is CSS-hidden at desktop widths; make sure state cannot stay open across a resize.
		const desktopQuery = globalThis.matchMedia(DESKTOP_MEDIA_QUERY);
		const handleDesktopChange = (event: MediaQueryListEvent) => {
			if (event.matches) {
				setOpen(false);
			}
		};

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape') {
				event.preventDefault();
				setOpen(false);
				menuButtonRef.current?.focus();
				return;
			}
			if (event.key !== 'Tab' || !drawer) {
				return;
			}
			const focusable = Array.from(drawer.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
			if (focusable.length === 0) {
				return;
			}
			const first = focusable.at(0);
			const last = focusable.at(-1);
			if (!first || !last) {
				return;
			}

			// Keep keyboard focus inside the open drawer until it is dismissed.
			if (event.shiftKey && document.activeElement === first) {
				event.preventDefault();
				last.focus();
			} else if (!event.shiftKey && document.activeElement === last) {
				event.preventDefault();
				first.focus();
			} else if (!drawer.contains(document.activeElement)) {
				event.preventDefault();
				first.focus();
			}
		};

		const handlePointerDown = (event: PointerEvent) => {
			const target = event.target;
			if (!(target instanceof Node)) {
				return;
			}
			if (drawer?.contains(target) || menuButtonRef.current?.contains(target)) {
				return;
			}
			setOpen(false);
		};

		desktopQuery.addEventListener('change', handleDesktopChange);
		globalThis.addEventListener('keydown', handleKeyDown);
		document.addEventListener('pointerdown', handlePointerDown);
		return () => {
			document.body.style.overflow = previousOverflow;
			desktopQuery.removeEventListener('change', handleDesktopChange);
			globalThis.removeEventListener('keydown', handleKeyDown);
			document.removeEventListener('pointerdown', handlePointerDown);
		};
	}, [open, variant]);

	if (variant === 'mobile') {
		return (
			<div className="lg:hidden">
				<button
					ref={menuButtonRef}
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
						ref={drawerRef}
						id="mobile-site-menu"
						className="absolute top-[calc(100%+1px)] right-0 left-0 max-h-[calc(100dvh-73px)] overflow-y-auto border-b border-line bg-surface p-4 shadow-lg"
					>
						<nav aria-label="Mobile primary">
							<ul className="space-y-1">
								{navigation.map((item) => {
									const active = isActive(pathname, item.href, item.external);
									const ItemIcon = item.icon;
									const className = `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
										active
											? 'bg-brand-tint text-brand-text'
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
		<div className="hidden items-center gap-3 lg:flex">
			<nav aria-label="Primary">
				<ul className="flex items-center gap-1">
					{navigation.map((item) => {
						const active = isActive(pathname, item.href, item.external);
						const className = `inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
							active
								? 'bg-brand-tint text-brand-text'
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
