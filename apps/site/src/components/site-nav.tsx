'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType } from 'react';
import { useState } from 'react';

import { ArticleIcon, BookIcon, DownloadIcon, HomeIcon, type IconProps } from '@/components/icons';
import { ThemeToggle } from '@/components/theme-toggle';

type IconComponent = ComponentType<IconProps>;

const navigation: ReadonlyArray<{
	href: string;
	label: string;
	icon: IconComponent;
}> = [
	{ href: '/', label: 'Home', icon: HomeIcon },
	{ href: '/docs', label: 'Docs', icon: BookIcon },
	{ href: '/articles', label: 'Articles', icon: ArticleIcon },
	{ href: '/download', label: 'Download', icon: DownloadIcon },
];

function isActive(pathname: string, href: string): boolean {
	if (href === '/') {
		return pathname === '/';
	}
	return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteNav({ variant }: { variant: 'desktop' | 'mobile' }) {
	const pathname = usePathname();
	const [open, setOpen] = useState(false);

	if (variant === 'mobile') {
		return (
			<div className="md:hidden">
				<button
					type="button"
					onClick={() => setOpen((v) => !v)}
					aria-label={open ? 'Close menu' : 'Open menu'}
					aria-expanded={open}
					aria-controls="mobile-site-menu"
					className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-soft text-ink transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
				>
					{open ? <CloseIcon /> : <MenuIcon />}
				</button>

				{open && (
					<div
						id="mobile-site-menu"
						className="absolute top-[calc(100%+1px)] right-0 left-0 border-b border-line bg-surface/98 p-4 shadow-lg backdrop-blur"
					>
						<nav aria-label="Mobile primary">
							<ul className="space-y-1">
								{navigation.map((item) => {
									const active = isActive(pathname, item.href);
									const ItemIcon = item.icon;
									return (
										<li key={item.href}>
											<Link
												href={item.href}
												onClick={() => setOpen(false)}
												aria-current={active ? 'page' : undefined}
												className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
													active
														? 'bg-brand-tint text-brand'
														: 'text-ink-light hover:bg-tertiary hover:text-ink'
												}`}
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
						const active = isActive(pathname, item.href);
						return (
							<li key={item.href}>
								<Link
									href={item.href}
									aria-current={active ? 'page' : undefined}
									className={`inline-flex items-center rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
										active
											? 'bg-brand-tint text-brand'
											: 'text-ink-light hover:bg-tertiary hover:text-ink'
									}`}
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
