import { getItemAsync, setItemAsync } from 'expo-secure-store';
import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useState,
} from 'react';
import { Platform, useColorScheme } from 'react-native';
import { type AppColors, type ThemeName, themes } from './theme';

interface ThemeContextValue {
	theme: ThemeName;
	colors: AppColors;
	setTheme: (theme: ThemeName) => void;
	toggleTheme: () => void;
}

const STORAGE_KEY = 'vcm-theme';
const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function isThemeName(value: string | null | undefined): value is ThemeName {
	return value === 'light' || value === 'dark';
}

async function loadTheme(): Promise<ThemeName | undefined> {
	if (Platform.OS === 'web') {
		const value = globalThis.localStorage?.getItem(STORAGE_KEY) ?? undefined;
		return isThemeName(value) ? value : undefined;
	}
	const value = await getItemAsync(STORAGE_KEY);
	return isThemeName(value) ? value : undefined;
}

async function saveTheme(theme: ThemeName): Promise<void> {
	if (Platform.OS === 'web') {
		globalThis.localStorage?.setItem(STORAGE_KEY, theme);
		return;
	}
	await setItemAsync(STORAGE_KEY, theme);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
	const system = useColorScheme();
	const [theme, setThemeState] = useState<ThemeName>(system === 'dark' ? 'dark' : 'light');
	useEffect(() => {
		let active = true;
		loadTheme()
			.then((stored) => {
				if (!active) {
					return;
				}
				if (stored) {
					setThemeState(stored);
				}
			})
			.catch(() => undefined);
		return () => {
			active = false;
		};
	}, []);

	const setTheme = useCallback((next: ThemeName) => {
		setThemeState(next);
		saveTheme(next).catch(() => undefined);
	}, []);

	const value = useMemo<ThemeContextValue>(
		() => ({
			theme,
			colors: themes[theme],
			setTheme,
			toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'),
		}),
		[theme, setTheme],
	);

	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
	const value = useContext(ThemeContext);
	if (!value) {
		throw new Error('useTheme must be used within ThemeProvider');
	}
	return value;
}
