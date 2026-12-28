import { normalizeScannedId } from '@vcm/shared/contracts';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import {
	ActivityIndicator,
	Modal,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/theme-provider';
import { useCustodyStyles } from './custody-ui';

interface QrScannerFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	error?: string;
	hint?: string;
	placeholder?: string;
	disabled?: boolean;
	scanButtonLabel?: string;
}

/**
 * QR entry for custody steps: an expo-camera scanner modal with a
 * manual/paste fallback that is always available. Permission is requested
 * only when the scanner opens; scanning stops on the first detection and a
 * lock ref prevents duplicate scans from repeated camera frames.
 */
export function QrScannerField({
	label,
	value,
	onChange,
	error,
	hint,
	placeholder,
	disabled = false,
	scanButtonLabel = 'Scan QR',
}: QrScannerFieldProps) {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const localStyles = makeStyles(colors);
	const [permission, requestPermission] = useCameraPermissions();
	const [isScannerOpen, setIsScannerOpen] = useState(false);
	const [cameraError, setCameraError] = useState<string | undefined>(undefined);
	const scannedRef = useRef(false);
	const effectiveError = error ?? cameraError;
	const permissionGranted = permission?.granted === true;

	useEffect(() => {
		if (isScannerOpen && permission === null) {
			requestPermission().catch(() => undefined);
		}
	}, [isScannerOpen, permission, requestPermission]);

	function openScanner() {
		if (disabled) {
			return;
		}
		setCameraError(undefined);
		scannedRef.current = false;
		setIsScannerOpen(true);
	}

	function handleBarcodeScanned(result: { data: string }) {
		if (scannedRef.current) {
			return;
		}
		scannedRef.current = true;
		setIsScannerOpen(false);
		const scannedId = normalizeScannedId(result.data);
		if (scannedId !== null) {
			setCameraError(undefined);
			onChange(scannedId);
		} else {
			setCameraError(
				'The scanned code is not a valid ID for this step. Try scanning again or type the ID manually.',
			);
		}
	}

	function handleManualChange(nextValue: string) {
		setCameraError(undefined);
		onChange(nextValue);
	}

	return (
		<View style={localStyles.root}>
			<Text style={styles.label}>{label}</Text>
			<View style={localStyles.row}>
				<TextInput
					style={[
						styles.input,
						localStyles.flexInput,
						effectiveError !== undefined && styles.inputError,
					]}
					value={value}
					onChangeText={handleManualChange}
					placeholder={placeholder ?? 'Paste or type the QR ID'}
					placeholderTextColor={colors.placeholder}
					autoCapitalize="none"
					autoCorrect={false}
					autoComplete="off"
					spellCheck={false}
					editable={!disabled}
					accessibilityLabel={label}
					accessibilityHint={hint}
				/>
				<Pressable
					onPress={openScanner}
					disabled={disabled}
					accessibilityRole="button"
					accessibilityLabel={`${scanButtonLabel}: ${label}`}
					style={({ pressed }) => [
						styles.secondaryButton,
						localStyles.scanButton,
						pressed && styles.pressed,
						disabled && styles.disabledButton,
					]}
				>
					<Text style={styles.secondaryButtonText}>{scanButtonLabel}</Text>
				</Pressable>
			</View>

			{effectiveError !== undefined ? (
				<Text style={styles.inlineError} accessibilityRole="alert">
					{effectiveError}
				</Text>
			) : hint ? (
				<Text style={styles.hintText}>{hint}</Text>
			) : null}

			<Modal
				visible={isScannerOpen}
				animationType="slide"
				statusBarTranslucent
				onRequestClose={() => setIsScannerOpen(false)}
			>
				<SafeAreaView style={localStyles.modalSafe}>
					<View style={localStyles.modalHeader}>
						<Text style={localStyles.modalTitle} accessibilityRole="header">
							Scan QR code
						</Text>
						<Pressable
							onPress={() => setIsScannerOpen(false)}
							accessibilityRole="button"
							accessibilityLabel="Close QR scanner"
							hitSlop={8}
							style={({ pressed }) => [
								localStyles.closeButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={localStyles.closeButtonText}>×</Text>
						</Pressable>
					</View>

					{permissionGranted ? (
						<>
							<CameraView
								style={localStyles.camera}
								barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
								onBarcodeScanned={handleBarcodeScanned}
								accessibilityLabel="Camera preview. Point at a QR code to scan."
							/>
							<Text style={localStyles.modalHint} accessibilityLiveRegion="polite">
								Point the camera at the QR code. Scanning stops after the first
								valid code.
							</Text>
						</>
					) : permission === null ? (
						<View style={localStyles.permissionBox}>
							<ActivityIndicator size="large" color={colors.accent} />
							<Text style={localStyles.permissionText}>
								Checking camera permission…
							</Text>
						</View>
					) : (
						<View style={localStyles.permissionBox}>
							<Text style={localStyles.permissionText} accessibilityRole="alert">
								Camera access is not allowed. You can allow it to scan QR codes, or
								close this and type or paste the ID instead.
							</Text>
							<Pressable
								onPress={() => {
									requestPermission().catch(() => undefined);
								}}
								accessibilityRole="button"
								accessibilityLabel="Allow camera access"
								style={({ pressed }) => [
									styles.primaryButton,
									pressed && styles.pressed,
								]}
							>
								<Text style={styles.primaryButtonText}>Allow camera access</Text>
							</Pressable>
							<Pressable
								onPress={() => setIsScannerOpen(false)}
								accessibilityRole="button"
								accessibilityLabel="Close scanner and enter the ID manually"
								style={({ pressed }) => [
									styles.secondaryButton,
									pressed && styles.pressed,
								]}
							>
								<Text style={styles.secondaryButtonText}>Enter manually</Text>
							</Pressable>
						</View>
					)}
				</SafeAreaView>
			</Modal>
		</View>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		root: { gap: 8 },
		row: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
		flexInput: { flex: 1 },
		scanButton: { justifyContent: 'center' },
		modalSafe: { flex: 1, backgroundColor: colors.background },
		modalHeader: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			paddingHorizontal: 20,
			paddingVertical: 14,
		},
		modalTitle: { color: colors.text, fontSize: 20, fontWeight: '700' },
		closeButton: {
			width: 42,
			height: 42,
			borderRadius: 12,
			alignItems: 'center',
			justifyContent: 'center',
		},
		closeButtonText: { color: colors.text, fontSize: 28, lineHeight: 30 },
		camera: { flex: 1, marginHorizontal: 20, borderRadius: 20, overflow: 'hidden' },
		modalHint: {
			color: colors.muted,
			fontSize: 14,
			lineHeight: 20,
			textAlign: 'center',
			paddingHorizontal: 24,
			paddingVertical: 16,
		},
		permissionBox: {
			flex: 1,
			alignItems: 'center',
			justifyContent: 'center',
			gap: 16,
			paddingHorizontal: 24,
		},
		permissionText: {
			color: colors.textSecondary,
			fontSize: 15,
			lineHeight: 22,
			textAlign: 'center',
		},
	});
}
