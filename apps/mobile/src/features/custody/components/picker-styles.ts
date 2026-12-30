import { StyleSheet } from 'react-native';
import type { AppColors } from '@/theme/theme';

/**
 * Shared trigger and bottom-sheet styles for custody pickers so the location
 * and runner dropdowns keep the same compact, consistent appearance.
 */
export function makePickerStyles(colors: AppColors) {
	return StyleSheet.create({
		root: { gap: 8 },
		trigger: {
			backgroundColor: colors.inputBackground,
			borderColor: colors.inputBorder,
			borderWidth: 1,
			borderRadius: 14,
			minHeight: 58,
			paddingHorizontal: 16,
			paddingVertical: 10,
			flexDirection: 'row',
			alignItems: 'center',
			gap: 12,
		},
		triggerCopy: { flex: 1, gap: 2 },
		triggerTitle: { color: colors.text, fontSize: 15, fontWeight: '600' },
		triggerSub: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
		placeholder: { color: colors.placeholder, fontSize: 15 },
		chevron: { color: colors.muted, fontSize: 18, fontWeight: '700' },
		modalRoot: { flex: 1, justifyContent: 'flex-end' },
		backdrop: {
			position: 'absolute',
			top: 0,
			right: 0,
			bottom: 0,
			left: 0,
			backgroundColor: 'rgba(2, 6, 23, 0.55)',
		},
		sheet: {
			maxHeight: '78%',
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderTopLeftRadius: 24,
			borderTopRightRadius: 24,
			borderWidth: 1,
			paddingHorizontal: 20,
			paddingTop: 18,
			paddingBottom: 28,
			gap: 10,
		},
		sheetHeader: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 12,
		},
		sheetTitle: { color: colors.text, fontSize: 18, fontWeight: '700', flex: 1 },
		closeButton: {
			width: 40,
			height: 40,
			borderRadius: 12,
			alignItems: 'center',
			justifyContent: 'center',
		},
		closeButtonText: { color: colors.muted, fontSize: 18, fontWeight: '700' },
		list: { flexGrow: 0 },
		listContent: { gap: 10, paddingBottom: 4 },
	});
}
