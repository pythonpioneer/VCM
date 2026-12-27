export type ThemeName = 'light' | 'dark';

export interface AppColors {
	background: string;
	surface: string;
	surfaceSoft: string;
	border: string;
	divider: string;
	text: string;
	textSecondary: string;
	muted: string;
	subtle: string;
	placeholder: string;
	inputBackground: string;
	inputBorder: string;
	focus: string;
	accent: string;
	accentPressed: string;
	accentText: string;
	errorBackground: string;
	errorBorder: string;
	errorText: string;
	inlineError: string;
	successBackground: string;
	successBorder: string;
	successText: string;
}

export const themes: Record<ThemeName, AppColors> = {
	light: {
		background: '#f8fafc',
		surface: '#ffffff',
		surfaceSoft: '#f1f5f9',
		border: '#dbe4ee',
		divider: '#e2e8f0',
		text: '#0f172a',
		textSecondary: '#334155',
		muted: '#475569',
		subtle: '#64748b',
		placeholder: '#64748b',
		inputBackground: '#ffffff',
		inputBorder: '#cbd5e1',
		focus: '#0ea5e9',
		accent: '#0284c7',
		accentPressed: '#0369a1',
		accentText: '#ffffff',
		errorBackground: 'rgba(239, 68, 68, 0.08)',
		errorBorder: 'rgba(239,68,68,0.35)',
		errorText: '#b91c1c',
		inlineError: '#dc2626',
		successBackground: 'rgba(16, 185, 129, 0.10)',
		successBorder: 'rgba(16, 185, 129, 0.28)',
		successText: '#047857',
	},
	dark: {
		background: '#020617',
		surface: '#0f172a',
		surfaceSoft: '#111a2e',
		border: 'rgba(255,255,255,0.08)',
		divider: 'rgba(255,255,255,0.08)',
		text: '#f8fafc',
		textSecondary: '#cbd5e1',
		muted: '#94a3b8',
		subtle: '#64748b',
		placeholder: '#64748b',
		inputBackground: '#020617',
		inputBorder: '#334155',
		focus: '#38bdf8',
		accent: '#38bdf8',
		accentPressed: '#7dd3fc',
		accentText: '#020617',
		errorBackground: 'rgba(239, 68, 68, 0.12)',
		errorBorder: 'rgba(239,239,68,0.45)',
		errorText: '#fecaca',
		inlineError: '#fca5a5',
		successBackground: 'rgba(16, 185, 129, 0.12)',
		successBorder: 'rgba(16, 185, 129, 0.35)',
		successText: '#a7f3d0',
	},
};
