import { EMPLOYEE_ROLE_LABELS, type EmployeeRole } from '@vcm/shared/contracts';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/theme-provider';

const roleTone: Record<EmployeeRole, { light: string; dark: string; background: string }> = {
	ADMIN: { light: '#0369a1', dark: '#bae6fd', background: 'rgba(14, 165, 233, 0.12)' },
	OPERATIONS_MANAGER: {
		light: '#6d28d9',
		dark: '#ddd6fe',
		background: 'rgba(139, 92, 246, 0.12)',
	},
	WAREHOUSE_EMPLOYEE: {
		light: '#b45309',
		dark: '#fde68a',
		background: 'rgba(245, 158, 11, 0.12)',
	},
	RUNNER: { light: '#047857', dark: '#a7f3d0', background: 'rgba(16, 185, 129, 0.12)' },
	WORKSHOP_EMPLOYEE: {
		light: '#be123c',
		dark: '#fecdd3',
		background: 'rgba(244, 63, 94, 0.12)',
	},
	SHOWROOM_EMPLOYEE: {
		light: '#a21caf',
		dark: '#f5d0fe',
		background: 'rgba(217, 70, 239, 0.12)',
	},
	VIEWER: { light: '#475569', dark: '#cbd5e1', background: 'rgba(100, 116, 139, 0.12)' },
};

export function RoleBadge({ role }: { role: EmployeeRole }) {
	const { theme } = useTheme();
	const tone = roleTone[role];
	return (
		<View
			style={[
				styles.badge,
				{ backgroundColor: tone.background, borderColor: tone.background },
			]}
		>
			<Text style={[styles.label, { color: theme === 'dark' ? tone.dark : tone.light }]}>
				{EMPLOYEE_ROLE_LABELS[role]}
			</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	badge: {
		borderWidth: 1,
		borderRadius: 999,
		paddingHorizontal: 10,
		paddingVertical: 4,
		alignSelf: 'flex-start',
	},
	label: { fontSize: 11, fontWeight: '700' },
});
