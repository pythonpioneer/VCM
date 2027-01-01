export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'vcm-theme';

const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';

/**
 * Stored choices win; otherwise the operating system preference decides the
 * first visit. Kept pure so the bootstrap script and client store share rules.
 */
export function resolveThemePreference(
	storedPreference: string | null,
	systemPrefersDark: boolean,
): Theme {
	if (storedPreference === 'light' || storedPreference === 'dark') {
		return storedPreference;
	}
	return systemPrefersDark ? 'dark' : 'light';
}

function readStoredPreference(): string | null {
	try {
		return globalThis.localStorage.getItem(THEME_STORAGE_KEY);
	} catch {
		// Storage can be blocked (private browsing, embedded webviews). Fall back to the OS theme.
		return null;
	}
}

function getSystemPrefersDark(): boolean {
	return (
		typeof globalThis.matchMedia === 'function' &&
		globalThis.matchMedia(DARK_MEDIA_QUERY).matches
	);
}

function resolveEnvironmentTheme(): Theme {
	return resolveThemePreference(readStoredPreference(), getSystemPrefersDark());
}

function applyTheme(theme: Theme): void {
	const root = document.documentElement;
	root.classList.toggle('dark', theme === 'dark');
	root.style.colorScheme = theme;
}

let currentTheme: Theme | undefined;
let listenersBound = false;
const listeners = new Set<() => void>();

function notify(): void {
	for (const listener of listeners) {
		listener();
	}
}

function syncFromEnvironment(): void {
	const next = resolveEnvironmentTheme();
	if (next === currentTheme) {
		return;
	}
	currentTheme = next;
	applyTheme(next);
	notify();
}

function bindEnvironmentListeners(): void {
	if (listenersBound) {
		return;
	}
	listenersBound = true;

	// Another tab changed or cleared the stored preference.
	globalThis.addEventListener('storage', syncFromEnvironment);
	// The OS switched appearance and the visitor has no explicit stored choice.
	if (typeof globalThis.matchMedia === 'function') {
		globalThis.matchMedia(DARK_MEDIA_QUERY).addEventListener('change', syncFromEnvironment);
	}
}

function ensureInitialized(): Theme {
	if (typeof globalThis.window === 'undefined') {
		return 'light';
	}
	if (currentTheme === undefined) {
		currentTheme = resolveEnvironmentTheme();
	}
	applyTheme(currentTheme);
	bindEnvironmentListeners();
	return currentTheme;
}

/** Snapshot consumed by useSyncExternalStore; all theme toggles share this value. */
export function getThemeSnapshot(): Theme {
	return ensureInitialized();
}

/** Server and hydration snapshot: the inline script handles the pre-hydration class. */
export function getThemeServerSnapshot(): Theme {
	return 'light';
}

export function subscribeTheme(listener: () => void): () => void {
	ensureInitialized();
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function setTheme(theme: Theme): void {
	ensureInitialized();
	currentTheme = theme;
	applyTheme(theme);
	try {
		globalThis.localStorage.setItem(THEME_STORAGE_KEY, theme);
	} catch {
		// The theme still applies for this tab even when persistence is unavailable.
	}
	notify();
}
