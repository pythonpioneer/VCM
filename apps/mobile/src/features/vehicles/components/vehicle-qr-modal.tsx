import { VEHICLE_STATUS_LABELS, type VehicleListItem } from '@vcm/shared/contracts';
import {
	ActivityIndicator,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useTheme } from '@/theme/theme-provider';
import { useVehicleQrCode } from '../hooks/use-vehicle-qr';
import { getVehicleQrErrorMessage } from '../services/vehicle.service';

interface VehicleQrModalProps {
	vehicle: VehicleListItem;
	onClose: () => void;
}

type Styles = ReturnType<typeof makeStyles>;

function getVehicleName(vehicle: VehicleListItem): string {
	const parts = [vehicle.brand, vehicle.model, vehicle.variant].filter(
		(part): part is string => typeof part === 'string' && part.trim().length > 0,
	);
	return parts.length > 0 ? parts.join(' ') : vehicle.vehicleCode;
}

/**
 * ADMIN/OM-only modal that fetches the vehicle UUID from GET /vehicles/:id/qr
 * and renders it as a QR code. The payload matches what custody scanners read.
 */
export function VehicleQrModal({ vehicle, onClose }: VehicleQrModalProps) {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const qrQuery = useVehicleQrCode(vehicle.id);
	const qrCode = qrQuery.data?.qrCode;

	return (
		<Modal visible transparent animationType="fade" onRequestClose={onClose}>
			<View style={styles.backdrop}>
				<View style={styles.panel}>
					<ScrollView
						keyboardShouldPersistTaps="handled"
						contentContainerStyle={styles.content}
					>
						<View style={styles.header}>
							<View style={styles.headerCopy}>
								<Text style={styles.eyebrow}>FLEET</Text>
								<Text style={styles.title}>Vehicle QR code</Text>
								<Text style={styles.subtitle}>
									Print this code and stick it on the vehicle. Scanning it starts the
									verified custody flow for this vehicle.
								</Text>
							</View>
							<Pressable
								onPress={onClose}
								accessibilityRole="button"
								accessibilityLabel="Close vehicle QR code"
								style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
							>
								<Text style={styles.closeButtonText}>✕</Text>
							</Pressable>
						</View>

						{qrQuery.isLoading ? (
							<View style={styles.stateCard}>
								<ActivityIndicator color={colors.accent} />
								<Text style={styles.stateText}>Generating QR code…</Text>
							</View>
						) : qrQuery.isError || qrCode === undefined ? (
							<View style={styles.errorBlock}>
								<Text style={styles.errorText} accessibilityRole="alert">
									{getVehicleQrErrorMessage(qrQuery.error)}
								</Text>
								<Pressable
									onPress={() => {
										qrQuery.refetch().catch(() => undefined);
									}}
									accessibilityRole="button"
									accessibilityLabel="Try generating the QR code again"
									style={({ pressed }) => [
										styles.primaryButton,
										pressed && styles.pressed,
									]}
								>
									<Text style={styles.primaryButtonText}>Try again</Text>
								</Pressable>
							</View>
						) : (
							<View style={styles.qrBlock}>
								<View style={styles.qrFrame}>
									<QRCode
										value={qrCode}
										size={220}
										color="#0f172a"
										backgroundColor="#ffffff"
										ecl="M"
									/>
								</View>
								<View style={styles.details}>
									<Detail label="Vehicle" value={getVehicleName(vehicle)} styles={styles} />
									<Detail label="Code" value={vehicle.vehicleCode} styles={styles} mono />
									<Detail
										label="Status"
										value={VEHICLE_STATUS_LABELS[vehicle.status]}
										styles={styles}
									/>
									<Detail label="Chassis" value={vehicle.chassisNumber} styles={styles} mono />
								</View>
								<Text style={styles.qrValue} selectable>
									{qrCode}
								</Text>
								<Text style={styles.hint}>
									Vehicle ID is shown above for manual entry if scanning is not possible.
								</Text>
								<Pressable
									onPress={onClose}
									accessibilityRole="button"
									accessibilityLabel="Done"
									style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
								>
									<Text style={styles.primaryButtonText}>Done</Text>
								</Pressable>
							</View>
						)}
					</ScrollView>
				</View>
			</View>
		</Modal>
	);
}

function Detail({
	label,
	value,
	styles,
	mono = false,
}: {
	label: string;
	value: string;
	styles: Styles;
	mono?: boolean;
}) {
	return (
		<View style={styles.detailRow}>
			<Text style={styles.detailLabel}>{label}</Text>
			<Text style={[styles.detailValue, mono && styles.mono]}>{value}</Text>
		</View>
	);
}

function makeStyles(colors: {
	background: string;
	surface: string;
	surfaceSoft: string;
	border: string;
	text: string;
	textSecondary: string;
	muted: string;
	accent: string;
	accentText: string;
	errorBackground: string;
	errorBorder: string;
	errorText: string;
}) {
	return StyleSheet.create({
		backdrop: {
			flex: 1,
			justifyContent: 'center',
			padding: 16,
			backgroundColor: 'rgba(2, 6, 23, 0.55)',
		},
		panel: {
			maxHeight: '92%',
			borderRadius: 24,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.background,
			overflow: 'hidden',
		},
		content: { padding: 20, gap: 18 },
		header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
		headerCopy: { flex: 1 },
		eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 2, color: '#0369a1' },
		title: { marginTop: 6, fontSize: 24, fontWeight: '800', color: colors.text },
		subtitle: { marginTop: 6, fontSize: 14, lineHeight: 21, color: colors.muted },
		closeButton: {
			minWidth: 44,
			minHeight: 44,
			alignItems: 'center',
			justifyContent: 'center',
			borderRadius: 22,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		closeButtonText: { fontSize: 16, color: colors.muted, fontWeight: '700' },
		stateCard: {
			minHeight: 160,
			alignItems: 'center',
			justifyContent: 'center',
			gap: 12,
			padding: 20,
			borderRadius: 18,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		stateText: { fontSize: 14, color: colors.muted },
		errorBlock: { gap: 12 },
		errorText: {
			padding: 14,
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			backgroundColor: colors.errorBackground,
			color: colors.errorText,
			fontSize: 14,
			lineHeight: 20,
		},
		qrBlock: { gap: 14, alignItems: 'center' },
		qrFrame: {
			padding: 16,
			borderRadius: 20,
			backgroundColor: '#ffffff',
			borderWidth: 1,
			borderColor: colors.border,
		},
		details: {
			alignSelf: 'stretch',
			borderRadius: 16,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			paddingHorizontal: 14,
			paddingVertical: 6,
		},
		detailRow: {
			flexDirection: 'row',
			justifyContent: 'space-between',
			gap: 12,
			paddingVertical: 10,
			borderBottomWidth: 1,
			borderBottomColor: colors.border,
		},
		detailLabel: {
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 0.8,
			color: colors.muted,
			textTransform: 'uppercase',
		},
		detailValue: { flex: 1, textAlign: 'right', fontSize: 14, fontWeight: '600', color: colors.text },
		qrValue: {
			fontFamily: 'Courier',
			fontSize: 11,
			lineHeight: 18,
			color: colors.muted,
			textAlign: 'center',
		},
		hint: { fontSize: 13, lineHeight: 19, color: colors.muted, textAlign: 'center' },
		primaryButton: {
			alignSelf: 'stretch',
			minHeight: 48,
			alignItems: 'center',
			justifyContent: 'center',
			borderRadius: 14,
			backgroundColor: colors.accent,
			paddingHorizontal: 16,
		},
		primaryButtonText: { fontSize: 15, fontWeight: '700', color: colors.accentText },
		pressed: { opacity: 0.82 },
		mono: { fontFamily: 'Courier', fontSize: 12 },
	});
}
