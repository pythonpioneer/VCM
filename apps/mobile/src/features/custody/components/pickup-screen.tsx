import {
	buildAcceptHandoverRequest,
	HANDOVER_MEDIUM_LABELS,
	HANDOVER_TTL_SECONDS,
	type Handover,
	normalizeScannedId,
} from '@vcm/shared/contracts';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
	ActivityIndicator,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	Text,
	View,
} from 'react-native';
import { useLocations } from '@/features/locations/hooks/use-locations';
import { useTheme } from '@/theme/theme-provider';
import { useAcceptHandover } from '../hooks/use-custody';
import { getAcceptErrorMessage, isCustodyExpiryError } from '../services/custody.service';
import { useCustodyStyles } from './custody-ui';
import { QrScannerField } from './qr-scanner-field';

export function PickupScreen() {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const router = useRouter();
	const [vehicleId, setVehicleId] = useState('');
	const [fieldError, setFieldError] = useState<string | undefined>(undefined);
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [wasExpired, setWasExpired] = useState(false);
	const [accepted, setAccepted] = useState<Handover | null>(null);
	const acceptHandover = useAcceptHandover();
	const locationsQuery = useLocations();
	const isPending = acceptHandover.isPending;
	const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data]);
	const scannedId = normalizeScannedId(vehicleId);

	const sourceLocationName = accepted?.fromLocationId
		? (locations.find((location) => location.id === accepted.fromLocationId)?.name ??
			accepted.fromLocationId)
		: undefined;
	const targetLocationName = accepted?.targetLocationId
		? (locations.find((location) => location.id === accepted.targetLocationId)?.name ??
			accepted.targetLocationId)
		: undefined;

	function handleSubmit() {
		if (isPending) {
			return;
		}
		setSubmitError(undefined);
		setWasExpired(false);
		const result = buildAcceptHandoverRequest(vehicleId);
		if (!result.ok) {
			setFieldError(result.error);
			return;
		}
		setFieldError(undefined);
		acceptHandover.mutate(result.data, {
			onSuccess: (handover) => {
				setAccepted(handover);
			},
			onError: (error) => {
				setWasExpired(isCustodyExpiryError(error));
				setSubmitError(getAcceptErrorMessage(error));
			},
		});
	}

	function reset() {
		setAccepted(null);
		setVehicleId('');
		setFieldError(undefined);
		setSubmitError(undefined);
		setWasExpired(false);
	}

	return (
		<KeyboardAvoidingView
			style={styles.screen}
			behavior={Platform.OS === 'ios' ? 'padding' : undefined}
		>
			<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
				<View>
					<Text style={styles.eyebrow}>Custody</Text>
					<Text style={styles.pageTitle} accessibilityRole="header">
						Accept a pickup
					</Text>
					<Text style={styles.pageSubtitle}>
						Scan the bike QR to confirm you are taking custody. Only the runner assigned
						to this handover can accept it.
					</Text>
				</View>

				{accepted !== null && (
					<View style={styles.successCard} accessibilityLiveRegion="polite">
						<Text style={styles.successTitle}>Pickup accepted</Text>
						<Text style={styles.successText}>
							Vehicle <Text style={styles.mono}>{accepted.vehicleId}</Text> is now in
							your custody via {HANDOVER_MEDIUM_LABELS[accepted.medium].toLowerCase()}
							.{sourceLocationName ? ` It left ${sourceLocationName}.` : ''}
							{targetLocationName ? ` Deliver it to ${targetLocationName}.` : ''}
						</Text>
						<Pressable
							onPress={() => router.push('/custody/dropoff')}
							accessibilityRole="button"
							accessibilityLabel="Continue to dropoff"
							style={({ pressed }) => [
								styles.primaryButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.primaryButtonText}>Continue to dropoff</Text>
						</Pressable>
						<Pressable
							onPress={reset}
							accessibilityRole="button"
							accessibilityLabel="Accept another pickup"
							style={({ pressed }) => [
								styles.secondaryButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.secondaryButtonText}>Accept another pickup</Text>
						</Pressable>
					</View>
				)}

				<View style={styles.card}>
					<Text style={styles.sectionTitle}>Scan the vehicle QR</Text>
					{submitError !== undefined && (
						<View
							style={styles.errorBanner}
							accessibilityRole="alert"
							accessibilityLiveRegion="polite"
						>
							<Text style={styles.errorBannerText}>{submitError}</Text>
							{wasExpired && (
								<Text style={styles.errorBannerText}>
									This pickup window has closed. Ask the initiator to dispatch the
									vehicle again, then scan the bike QR within{' '}
									{HANDOVER_TTL_SECONDS / 60} minutes.
								</Text>
							)}
						</View>
					)}
					<QrScannerField
						label="Vehicle QR"
						value={vehicleId}
						onChange={(value) => {
							setVehicleId(value);
							setFieldError(undefined);
							setSubmitError(undefined);
							setWasExpired(false);
						}}
						error={fieldError}
						hint="Scan the QR on the bike you are about to collect."
						placeholder="Vehicle ID (UUID)"
						disabled={isPending}
					/>
					{scannedId !== null && (
						<Text style={styles.sectionText} accessibilityLiveRegion="polite">
							Scanned vehicle: <Text style={styles.mono}>{scannedId}</Text>
						</Text>
					)}
					<Pressable
						onPress={handleSubmit}
						disabled={isPending || scannedId === null}
						accessibilityRole="button"
						accessibilityLabel="Accept pickup"
						accessibilityState={{
							disabled: isPending || scannedId === null,
							busy: isPending,
						}}
						style={({ pressed }) => [
							styles.primaryButton,
							(isPending || scannedId === null) && styles.disabledButton,
							pressed && !isPending && styles.pressed,
						]}
					>
						{isPending && <ActivityIndicator size="small" color={colors.accentText} />}
						<Text style={styles.primaryButtonText}>
							{isPending ? 'Accepting pickup…' : 'Accept pickup'}
						</Text>
					</Pressable>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}
