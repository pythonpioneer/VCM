import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/theme-provider';

export function SessionLoadingScreen({ label = 'Restoring your session…' }: { label?: string }) {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	return (
		<SafeAreaView style={styles.safeArea}>
			<View style={styles.center}>
				<ActivityIndicator size="large" color={colors.accent} />
				<Text style={styles.loadingText} accessibilityRole="text">
					{label}
				</Text>
			</View>
		</SafeAreaView>
	);
}

export function SessionRestoreErrorScreen({
	message,
	onRetry,
}: {
	message: string;
	onRetry: () => void;
}) {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	return (
		<SafeAreaView style={styles.safeArea}>
			<View style={styles.center}>
				<View style={styles.card}>
					<Text style={styles.title} accessibilityRole="header">
						Session could not be restored
					</Text>
					<Text style={styles.errorText} accessibilityRole="alert">
						{message}
					</Text>
					<Pressable
						onPress={onRetry}
						accessibilityRole="button"
						accessibilityLabel="Try restoring the session again"
						style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
					>
						<Text style={styles.buttonText}>Try again</Text>
					</Pressable>
				</View>
			</View>
		</SafeAreaView>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		safeArea: { flex: 1, backgroundColor: colors.background },
		center: {
			flex: 1,
			alignItems: 'center',
			justifyContent: 'center',
			gap: 16,
			paddingHorizontal: 24,
		},
		loadingText: { color: colors.muted, fontSize: 14, textAlign: 'center' },
		card: {
			width: '100%',
			maxWidth: 420,
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 24,
			padding: 24,
			alignItems: 'center',
		},
		title: {
			color: colors.text,
			fontSize: 20,
			fontWeight: '700',
			textAlign: 'center',
		},
		errorText: {
			color: colors.muted,
			fontSize: 14,
			lineHeight: 21,
			marginTop: 12,
			textAlign: 'center',
		},
		button: {
			backgroundColor: colors.accent,
			borderRadius: 14,
			minHeight: 50,
			width: '100%',
			alignItems: 'center',
			justifyContent: 'center',
			marginTop: 24,
			paddingHorizontal: 16,
		},
		buttonPressed: { backgroundColor: colors.accentPressed },
		buttonText: { color: colors.accentText, fontSize: 14, fontWeight: '600' },
	});
}
