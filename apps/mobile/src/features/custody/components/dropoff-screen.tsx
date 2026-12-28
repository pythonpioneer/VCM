import {
	buildDropoffHandoverRequest,
	findHeldVehicle,
	getEligibleDestinations,
	HANDOVER_TTL_SECONDS,
	type Handover,
	normalizeScannedId,
	VEHICLE_STATUS_LABELS,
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
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { useLocations } from '@/features/locations/hooks/use-locations';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service';
import { useVehicles } from '@/features/vehicles/hooks/use-vehicles';
import { getVehicleListErrorMessage } from '@/features/vehicles/services/vehicle.service';
import { useTheme } from '@/theme/theme-provider';
import { useDropoffHandover } from '../hooks/use-custody';
import { getDropoffErrorMessage } from '../services/custody.service';
import {
	ExpiryCountdown,
	formatDateTime,
	formatLocationType,
	useCustodyStyles,
} from './custody-ui';
import { QrScannerField } from './qr-scanner-field';

function getVehicleName(vehicle: {
	brand: string;
	model: string;
	variant: string | null;
	vehicleCode: string;
}): string {
	const parts = [vehicle.brand, vehicle.model, vehicle.variant].filter(
		(part): part is string => typeof part === 'string' && part.trim().length > 0,
	);
	return parts.length > 0 ? parts.join(' ') : vehicle.vehicleCode;
}

export function DropoffScreen() {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const router = useRouter();
	const session = useAuthSession();
	const employee = session.employee;
	const [locationId, setLocationId] = useState('');
	const [fieldError, setFieldError] = useState<string | undefined>(undefined);
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [submitted, setSubmitted] = useState<Handover | null>(null);
	const dropoffHandover = useDropoffHandover();
	const vehiclesQuery = useVehicles({});
	const locationsQuery = useLocations();
	const isPending = dropoffHandover.isPending;

	const vehicles = useMemo(() => vehiclesQuery.data?.vehicles ?? [], [vehiclesQuery.data]);
	const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data]);
	const heldVehicle = employee ? findHeldVehicle(vehicles, employee.id) : null;
	const destinations = useMemo(() => getEligibleDestinations(locations), [locations]);
	const scannedLocationId = normalizeScannedId(locationId);
	const selectedDestination = locations.find((location) => location.id === scannedLocationId);

	function handleSubmit() {
		if (isPending || heldVehicle === null) {
			return;
		}
		setSubmitError(undefined);
		const result = buildDropoffHandoverRequest(locationId);
		if (!result.ok) {
			setFieldError(result.error);
			return;
		}
		setFieldError(undefined);
		dropoffHandover.mutate(result.data, {
			onSuccess: (handover) => {
				setSubmitted(handover);
				vehiclesQuery.refetch().catch(() => undefined);
			},
			onError: (error) => {
				setSubmitError(getDropoffErrorMessage(error));
				vehiclesQuery.refetch().catch(() => undefined);
			},
		});
	}

	function reset() {
		setSubmitted(null);
		setLocationId('');
		setFieldError(undefined);
		setSubmitError(undefined);
	}

	if (employee === null) {
		return null;
	}

	const header = (
		<View>
			<Text style={styles.eyebrow}>Custody</Text>
			<Text style={styles.pageTitle} accessibilityRole="header">
				Request a dropoff
			</Text>
			<Text style={styles.pageSubtitle}>
				Scan the QR of the destination location you were assigned to deliver to, then
				confirm. Destination staff complete the transfer by scanning the bike QR.
			</Text>
		</View>
	);

	if (vehiclesQuery.isLoading) {
		return (
			<ScrollView style={styles.screen} contentContainerStyle={styles.content}>
				{header}
				<View style={styles.card} accessibilityLabel="Loading the vehicle in your custody">
					<ActivityIndicator size="small" color={colors.accent} />
					<Text style={styles.sectionText}>Loading the vehicle in your custody…</Text>
				</View>
			</ScrollView>
		);
	}

	if (vehiclesQuery.isError && vehiclesQuery.data === undefined) {
		return (
			<ScrollView style={styles.screen} contentContainerStyle={styles.content}>
				{header}
				<View style={styles.stateCard}>
					<Text style={styles.stateTitle}>Held vehicle could not be loaded</Text>
					<Text style={styles.stateText} accessibilityRole="alert">
						{getVehicleListErrorMessage(vehiclesQuery.error)}
					</Text>
					<Pressable
						onPress={() => {
							vehiclesQuery.refetch().catch(() => undefined);
						}}
						accessibilityRole="button"
						accessibilityLabel="Try loading your held vehicle again"
						style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
					>
						<Text style={styles.primaryButtonText}>Try again</Text>
					</Pressable>
				</View>
			</ScrollView>
		);
	}

	if (heldVehicle === null) {
		return (
			<ScrollView style={styles.screen} contentContainerStyle={styles.content}>
				{header}
				<View style={styles.stateCard}>
					<Text style={styles.stateTitle}>You are not holding a vehicle</Text>
					<Text style={styles.stateText}>
						Accept a pickup first. Once a vehicle is in your custody you can request its
						dropoff at the assigned destination.
					</Text>
					<Pressable
						onPress={() => router.push('/custody/pickup')}
						accessibilityRole="button"
						accessibilityLabel="Accept a pickup"
						style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
					>
						<Text style={styles.primaryButtonText}>Accept a pickup</Text>
					</Pressable>
				</View>
			</ScrollView>
		);
	}

	return (
		<KeyboardAvoidingView
			style={styles.screen}
			behavior={Platform.OS === 'ios' ? 'padding' : undefined}
		>
			<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
				{header}

				<View style={styles.card}>
					<Text style={styles.eyebrow}>In your custody</Text>
					<Text style={styles.sectionTitle}>{getVehicleName(heldVehicle)}</Text>
					<Text style={styles.sectionText}>
						{heldVehicle.vehicleCode} · {VEHICLE_STATUS_LABELS[heldVehicle.status]}
						{heldVehicle.registrationNumber
							? ` · ${heldVehicle.registrationNumber}`
							: ''}
					</Text>
				</View>

				{submitted !== null && (
					<View style={styles.successCard} accessibilityLiveRegion="polite">
						<Text style={styles.successTitle}>Dropoff requested</Text>
						<Text style={styles.successText}>
							Destination staff must scan the bike QR within{' '}
							{HANDOVER_TTL_SECONDS / 60} minutes to complete the transfer. The
							vehicle stays in your custody until they accept it.
							{submitted.expiresAt
								? ` Expires at ${formatDateTime(submitted.expiresAt)}.`
								: ''}
						</Text>
						{submitted.expiresAt ? (
							<Text style={styles.successText}>
								Time left: <ExpiryCountdown expiresAt={submitted.expiresAt} />
							</Text>
						) : null}
						<Pressable
							onPress={reset}
							accessibilityRole="button"
							accessibilityLabel="Request another dropoff scan"
							style={({ pressed }) => [
								styles.secondaryButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.secondaryButtonText}>
								Request another dropoff scan
							</Text>
						</Pressable>
					</View>
				)}

				<View style={styles.card}>
					<Text style={styles.sectionTitle}>Scan the destination location QR</Text>
					{submitError !== undefined && (
						<View
							style={styles.errorBanner}
							accessibilityRole="alert"
							accessibilityLiveRegion="polite"
						>
							<Text style={styles.errorBannerText}>{submitError}</Text>
						</View>
					)}
					<QrScannerField
						label="Destination location QR"
						value={locationId}
						onChange={(value) => {
							setLocationId(value);
							setFieldError(undefined);
							setSubmitError(undefined);
						}}
						error={fieldError}
						hint="Scan the QR at the destination you were assigned during dispatch."
						placeholder="Location ID (UUID)"
						disabled={isPending}
					/>

					<Text style={styles.label}>No scanner? Pick the destination (optional)</Text>
					{locationsQuery.isLoading ? (
						<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
							<ActivityIndicator size="small" color={colors.accent} />
							<Text style={styles.hintText}>Loading locations…</Text>
						</View>
					) : locationsQuery.isError && locationsQuery.data === undefined ? (
						<View style={styles.errorBanner} accessibilityRole="alert">
							<Text style={styles.errorBannerText}>
								{getLocationsErrorMessage(locationsQuery.error)}
							</Text>
							<Pressable
								onPress={() => {
									locationsQuery.refetch().catch(() => undefined);
								}}
								accessibilityRole="button"
								accessibilityLabel="Retry loading locations"
								hitSlop={8}
							>
								<Text style={styles.bannerAction}>Retry</Text>
							</Pressable>
						</View>
					) : destinations.length === 0 ? (
						<Text style={styles.hintText}>No eligible destinations.</Text>
					) : (
						destinations.map((location) => {
							const selected = location.id === scannedLocationId;
							return (
								<Pressable
									key={location.id}
									onPress={() => {
										setLocationId(location.id);
										setFieldError(undefined);
									}}
									disabled={isPending}
									accessibilityRole="button"
									accessibilityLabel={`Select destination ${location.name}`}
									accessibilityState={{ selected, disabled: isPending }}
									style={({ pressed }) => [
										styles.optionRow,
										selected && styles.optionRowSelected,
										pressed && !isPending && styles.pressed,
									]}
								>
									<Text style={styles.optionTitle}>
										{location.name} ({location.code})
									</Text>
									<Text style={styles.optionSub}>
										{formatLocationType(location.type)}
										{selected ? ' · Selected' : ''}
									</Text>
								</Pressable>
							);
						})
					)}

					{selectedDestination ? (
						<Text style={styles.sectionText} accessibilityLiveRegion="polite">
							Destination: {selectedDestination.name} ({selectedDestination.code})
						</Text>
					) : scannedLocationId !== null ? (
						<Text style={styles.sectionText} accessibilityLiveRegion="polite">
							Scanned destination ID:{' '}
							<Text style={styles.mono}>{scannedLocationId}</Text>
						</Text>
					) : null}

					<Pressable
						onPress={handleSubmit}
						disabled={isPending || scannedLocationId === null}
						accessibilityRole="button"
						accessibilityLabel="Request dropoff"
						accessibilityState={{
							disabled: isPending || scannedLocationId === null,
							busy: isPending,
						}}
						style={({ pressed }) => [
							styles.primaryButton,
							(isPending || scannedLocationId === null) && styles.disabledButton,
							pressed && !isPending && styles.pressed,
						]}
					>
						{isPending && <ActivityIndicator size="small" color={colors.accentText} />}
						<Text style={styles.primaryButtonText}>
							{isPending ? 'Requesting dropoff…' : 'Request dropoff'}
						</Text>
					</Pressable>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}
