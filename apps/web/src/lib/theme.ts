export type Theme = 'light' | 'dark';

const STORAGE_KEY = 'vcm-theme';

export function getPreferredTheme(): Theme {
	if (typeof globalThis.window === 'undefined') return 'light';
	const stored = globalThis.localStorage.getItem(STORAGE_KEY);
	if (stored === 'light' || stored === 'dark') return stored;
	return globalThis.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function applyTheme(theme: Theme): void {
	document.documentElement.classList.toggle('dark', theme === 'dark');
	document.documentElement.style.colorScheme = theme;
}

export function setTheme(theme: Theme): void {
	globalThis.localStorage.setItem(STORAGE_KEY, theme);
	applyTheme(theme);
}
