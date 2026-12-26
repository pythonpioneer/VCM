import { useState } from 'react';
import { getPreferredTheme, setTheme, type Theme } from '@/lib/theme.ts';

export function ThemeToggle() {
	const [theme, setThemeState] = useState<Theme>(() => getPreferredTheme());

	function update(next: Theme) {
		setThemeState(next);
		setTheme(next);
	}

	const isDark = theme === 'dark';

	return (
		<div
			role="radiogroup"
			className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-1 shadow-sm backdrop-blur"
			aria-label="Theme"
		>
			<button
				type="button"
				onClick={() => update('light')}
				aria-label="Switch to light mode"
				aria-pressed={!isDark}
				className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
					!isDark
						? 'bg-[var(--bg-soft)] text-sky-600 dark:text-sky-400'
						: 'text-[var(--text-subtle)] hover:text-[var(--text)]'
				}`}
			>
				<SunIcon />
			</button>
			<button
				type="button"
				onClick={() => update('dark')}
				aria-label="Switch to dark mode"
				aria-pressed={isDark}
				className={`inline-flex h-9 w-9 items-center justify-center rounded-full transition ${
					isDark
						? 'bg-[var(--bg-soft)] text-sky-600 dark:text-sky-400'
						: 'text-[var(--text-subtle)] hover:text-[var(--text)]'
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
