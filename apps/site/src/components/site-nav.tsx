'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ComponentType } from 'react';

import { ArticleIcon, BookIcon, DownloadIcon, HomeIcon, type IconProps } from '@/components/icons';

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

	if (variant === 'mobile') {
		return (
			<nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 md:hidden">
				<ul className="grid h-[60px] grid-cols-4 border-t border-line bg-surface/95 backdrop-blur">
					{navigation.map((item) => {
						const active = isActive(pathname, item.href);
						const ItemIcon = item.icon;
						return (
							<li key={item.href}>
								<Link
									href={item.href}
									aria-current={active ? 'page' : undefined}
									className={`flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand ${
										active ? 'text-brand' : 'text-muted hover:text-ink'
									}`}
								>
									<ItemIcon className="h-5 w-5" />
									{item.label}
								</Link>
							</li>
						);
					})}
				</ul>
			</nav>
		);
	}

	return (
		<nav aria-label="Primary" className="hidden md:block">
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
	);
}
