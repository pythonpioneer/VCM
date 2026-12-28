import { formatHandoverCountdown, type LocationType } from '@vcm/shared/contracts';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { AppColors } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
	PROCUREMENT_POINT: 'Procurement point',
	YARD: 'Yard',
	WAREHOUSE: 'Warehouse',
	WORKSHOP: 'Workshop',
	STORE: 'Store',
	CUSTOMER: 'Customer',
};

export function formatLocationType(type: LocationType): string {
	return LOCATION_TYPE_LABELS[type];
}

export function formatDateTime(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return date.toLocaleString(undefined, {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: 'numeric',
		minute: '2-digit',
	});
}

/** Live remaining-time label for timed runner handovers. */
export function ExpiryCountdown({ expiresAt }: { expiresAt: string }) {
	const { colors } = useTheme();
	const [nowMs, setNowMs] = useState(() => Date.now());

	useEffect(() => {
		const timer = setInterval(() => setNowMs(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);

	return (
		<Text style={{ color: colors.text, fontWeight: '700' }}>
			{formatHandoverCountdown(expiresAt, nowMs)}
		</Text>
	);
}

export function useCustodyStyles() {
	const { colors } = useTheme();
	return makeSharedStyles(colors);
}

export type CustodyStyles = ReturnType<typeof makeSharedStyles>;

function makeSharedStyles(colors: AppColors) {
	return StyleSheet.create({
		screen: { flex: 1, backgroundColor: colors.background },
		content: { padding: 20, paddingBottom: 40, gap: 18 },
		eyebrow: {
			color: colors.focus,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 2,
			textTransform: 'uppercase',
		},
		pageTitle: { color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
		pageSubtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 2 },
		card: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 24,
			padding: 20,
			gap: 12,
		},
		sectionTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
		sectionText: { color: colors.muted, fontSize: 14, lineHeight: 21 },
		label: { color: colors.textSecondary, fontSize: 14, fontWeight: '500' },
		hintText: { color: colors.subtle, fontSize: 12, lineHeight: 18 },
		input: {
			backgroundColor: colors.inputBackground,
			borderColor: colors.inputBorder,
			borderWidth: 1,
			borderRadius: 14,
			color: colors.text,
			fontSize: 15,
			minHeight: 50,
			paddingHorizontal: 16,
			paddingVertical: 13,
		},
		inputMultiline: { minHeight: 88, textAlignVertical: 'top' },
		inputError: { borderColor: colors.errorBorder },
		inlineError: { color: colors.inlineError, fontSize: 13, lineHeight: 18 },
		primaryButton: {
			backgroundColor: colors.accent,
			borderRadius: 14,
			minHeight: 50,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'center',
			gap: 8,
			paddingHorizontal: 20,
		},
		primaryButtonText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
		secondaryButton: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 14,
			minHeight: 50,
			alignItems: 'center',
			justifyContent: 'center',
			paddingHorizontal: 16,
		},
		secondaryButtonText: { color: colors.text, fontSize: 14, fontWeight: '700' },
		pressed: { opacity: 0.8 },
		disabledButton: { opacity: 0.55 },
		errorBanner: {
			backgroundColor: colors.errorBackground,
			borderColor: colors.errorBorder,
			borderWidth: 1,
			borderRadius: 14,
			paddingHorizontal: 14,
			paddingVertical: 12,
			gap: 4,
		},
		errorBannerText: { color: colors.errorText, fontSize: 14, lineHeight: 20 },
		successCard: {
			backgroundColor: colors.successBackground,
			borderColor: colors.successBorder,
			borderWidth: 1,
			borderRadius: 24,
			padding: 20,
			gap: 10,
		},
		successTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
		successText: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
		mono: { fontFamily: 'monospace', fontSize: 12 },
		optionRow: {
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 14,
			backgroundColor: colors.inputBackground,
			paddingHorizontal: 14,
			paddingVertical: 12,
			gap: 2,
		},
		optionRowSelected: { borderColor: colors.accent },
		optionTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
		optionSub: { color: colors.subtle, fontSize: 13, lineHeight: 18 },
		mediumCard: {
			flex: 1,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 14,
			backgroundColor: colors.inputBackground,
			paddingHorizontal: 14,
			paddingVertical: 12,
			gap: 2,
		},
		mediumCardSelected: { borderColor: colors.accent, backgroundColor: colors.surfaceSoft },
		mediumTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
		mediumSub: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
		summaryLabel: {
			color: colors.subtle,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 1,
			textTransform: 'uppercase',
		},
		summaryValue: { color: colors.text, fontSize: 15, fontWeight: '600' },
		summaryBlock: { gap: 3 },
		actionCard: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 20,
			padding: 18,
			gap: 6,
		},
		actionCardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
		actionCardText: { color: colors.muted, fontSize: 14, lineHeight: 20 },
		stateCard: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 24,
			padding: 24,
			alignItems: 'center',
			gap: 8,
		},
		stateTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
		stateText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
		bannerAction: { color: colors.focus, fontSize: 13, fontWeight: '700' },
	});
}
