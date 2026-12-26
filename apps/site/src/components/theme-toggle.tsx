'use client';

import { useEffect, useState } from 'react';

type Theme = 'light' | 'dark';

const STORAGE_KEY = 'vcm-theme';

function getPreferredTheme(): Theme {
	if (typeof globalThis.window === 'undefined') return 'light';
	const stored = globalThis.localStorage.getItem(STORAGE_KEY);
	if (stored === 'light' || stored === 'dark') return stored;
	return globalThis.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme: Theme) {
	const root = document.documentElement;
	root.classList.toggle('dark', theme === 'dark');
	root.style.colorScheme = theme;
}

export function ThemeToggle({ variant }: { variant: 'desktop' | 'mobile' }) {
	const [theme, setTheme] = useState<Theme>('light');
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		const current = getPreferredTheme();
		setTheme(current);
		applyTheme(current);
		setMounted(true);
	}, []);

	function updateTheme(next: Theme) {
		setTheme(next);
		globalThis.localStorage.setItem(STORAGE_KEY, next);
		applyTheme(next);
	}

	const isDark = theme === 'dark';

	if (variant === 'mobile') {
		return (
			<button
				type="button"
				onClick={() => updateTheme(isDark ? 'light' : 'dark')}
				aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
				aria-pressed={isDark}
				className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-light transition-colors hover:bg-tertiary hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
			>
				<span className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-surface-soft text-ink">
					{mounted && isDark ? <SunIcon /> : <MoonIcon />}
				</span>
				<span>{mounted && isDark ? 'Light mode' : 'Dark mode'}</span>
			</button>
		);
	}

	return (
		<div className="hidden items-center rounded-full border border-line bg-surface-soft p-1 md:inline-flex">
			<button
				type="button"
				onClick={() => updateTheme('light')}
				aria-label="Switch to light mode"
				aria-pressed={!isDark}
				className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
					!isDark ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink'
				}`}
			>
				<SunIcon />
			</button>
			<button
				type="button"
				onClick={() => updateTheme('dark')}
				aria-label="Switch to dark mode"
				aria-pressed={isDark}
				className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
					isDark ? 'bg-surface text-brand shadow-sm' : 'text-muted hover:text-ink'
				}`}
			>
				<MoonIcon />
			</button>
		</div>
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
