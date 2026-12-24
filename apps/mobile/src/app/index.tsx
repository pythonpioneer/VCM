import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
	return (
		<SafeAreaView style={styles.safeArea}>
			<View style={styles.container}>
				<Text style={styles.title}>VCM</Text>
				<Text style={styles.subtitle}>Vehicle Custody Management</Text>
				<Text style={styles.body}>Mobile app foundation is ready.</Text>
			</View>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	safeArea: {
		flex: 1,
		backgroundColor: '#0f172a',
	},
	container: {
		flex: 1,
		alignItems: 'center',
		justifyContent: 'center',
		gap: 8,
		padding: 24,
	},
	title: {
		color: '#f8fafc',
		fontSize: 40,
		fontWeight: '700',
		letterSpacing: 2,
	},
	subtitle: {
		color: '#cbd5e1',
		fontSize: 18,
		fontWeight: '500',
	},
	body: {
		color: '#94a3b8',
		fontSize: 14,
	},
});
