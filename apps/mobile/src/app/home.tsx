import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/theme-provider';

export default function HomeScreen() {
	const { colors, theme, toggleTheme } = useTheme();
	const styles = makeStyles(colors);
	return (
		<SafeAreaView style={styles.safeArea}>
			<View style={styles.topRow}>
				<Pressable
					onPress={toggleTheme}
					accessibilityRole="button"
					accessibilityLabel={
						theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
					}
					style={styles.themeButton}
				>
					<Text style={styles.themeButtonText}>
						{theme === 'dark' ? 'Light mode' : 'Dark mode'}
					</Text>
				</Pressable>
			</View>
			<View style={styles.container}>
				<Text style={styles.title}>VCM</Text>
				<Text style={styles.subtitle}>Vehicle Custody Management</Text>
				<Text style={styles.body}>Mobile app foundation is ready.</Text>
			</View>
		</SafeAreaView>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		safeArea: { flex: 1, backgroundColor: colors.background },
		topRow: { alignItems: 'flex-end', paddingHorizontal: 20, paddingTop: 12 },
		themeButton: {
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			paddingHorizontal: 14,
			paddingVertical: 10,
			borderRadius: 999,
		},
		themeButtonText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 24 },
		title: { color: colors.text, fontSize: 40, fontWeight: '700', letterSpacing: 2 },
		subtitle: { color: colors.textSecondary, fontSize: 18, fontWeight: '500' },
		body: { color: colors.muted, fontSize: 14 },
	});
}
