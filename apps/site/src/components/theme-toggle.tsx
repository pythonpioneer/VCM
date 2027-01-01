'use client';

import { useSyncExternalStore } from 'react';

import { getThemeServerSnapshot, getThemeSnapshot, setTheme, subscribeTheme } from '@/lib/theme';

export function ThemeToggle({ variant }: { variant: 'desktop' | 'mobile' }) {
	// Both toggle instances subscribe to one store, so breakpoint changes and
	// cross-tab updates can never leave them showing different themes.
	const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getThemeServerSnapshot);

	const isDark = theme === 'dark';

	if (variant === 'mobile') {
		return (
			<button
				type="button"
				onClick={() => setTheme(isDark ? 'light' : 'dark')}
				aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
				className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-ink-light transition-colors hover:bg-tertiary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
			>
				<span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface text-ink">
					{isDark ? <SunIcon /> : <MoonIcon />}
				</span>
				<span>{isDark ? 'Light mode' : 'Dark mode'}</span>
			</button>
		);
	}

	return (
		<fieldset
			aria-label="Color theme"
			className="m-0 hidden min-w-0 items-center rounded-full border border-line bg-surface p-1 lg:inline-flex"
		>
			<legend className="sr-only">Color theme</legend>
			<button
				type="button"
				onClick={() => setTheme('light')}
				aria-label="Light theme"
				aria-pressed={!isDark}
				className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
					!isDark
						? 'bg-surface-soft text-brand-text shadow-sm'
						: 'text-muted hover:text-ink'
				}`}
			>
				<SunIcon />
			</button>
			<button
				type="button"
				onClick={() => setTheme('dark')}
				aria-label="Dark theme"
				aria-pressed={isDark}
				className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
					isDark
						? 'bg-surface-soft text-brand-text shadow-sm'
						: 'text-muted hover:text-ink'
				}`}
			>
				<MoonIcon />
			</button>
		</fieldset>
	);
}

function SunIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className="h-4 w-4"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
		>
			<circle cx="12" cy="12" r="4" />
			<path d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.55 1.55M17.55 17.55l1.55 1.55M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.55-1.55M17.55 6.45l1.55-1.55" />
		</svg>
	);
}

function MoonIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className="h-4 w-4"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
		>
			<path d="M14.5 3a7.5 7.5 0 1 0 6.5 10.8A6.5 6.5 0 0 1 14.5 3Z" />
		</svg>
	);
}
