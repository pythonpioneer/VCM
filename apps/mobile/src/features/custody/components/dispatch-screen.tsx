import {
	buildCreateHandoverRequest,
	canViewEmployees,
	type DispatchFieldErrors,
	getEligibleDestinations,
	HANDOVER_MEDIUM_LABELS,
	HANDOVER_REMARKS_MAX_LENGTH,
	HANDOVER_TTL_SECONDS,
	type Handover,
	type HandoverMedium,
	isDispatchEligibleVehicle,
	LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH,
	normalizeScannedId,
	parseDispatchVehicleIdentifier,
	VEHICLE_STATUS_LABELS,
} from '@vcm/shared/contracts';
import { useEffect, useMemo, useState } from 'react';
import {
	ActivityIndicator,
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	Text,
	TextInput,
	View,
} from 'react-native';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { useEmployees } from '@/features/employees/hooks/use-employees';
import { useLocations } from '@/features/locations/hooks/use-locations';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service';
import { useVehicles } from '@/features/vehicles/hooks/use-vehicles';
import { getVehicleListErrorMessage } from '@/features/vehicles/services/vehicle.service';
import { useTheme } from '@/theme/theme-provider';
import { useCreateHandover } from '../hooks/use-custody';
import { getDispatchErrorMessage, isCustodyExpiryError } from '../services/custody.service';
import {
	ExpiryCountdown,
	formatDateTime,
	formatLocationType,
	useCustodyStyles,
} from './custody-ui';
import { QrScannerField } from './qr-scanner-field';

const SEARCH_DEBOUNCE_MS = 300;
const PICKER_ROW_LIMIT = 12;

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

export function DispatchScreen() {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const session = useAuthSession();
	const employee = session.employee;
	const [vehicleIdentifier, setVehicleIdentifier] = useState('');
	const [destinationId, setDestinationId] = useState('');
	const [medium, setMedium] = useState<HandoverMedium>('RUNNER');
	const [runnerId, setRunnerId] = useState('');
	const [runnerLabel, setRunnerLabel] = useState<string | undefined>(undefined);
	const [logisticServiceVehicleNumber, setLogisticServiceVehicleNumber] = useState('');
	const [remarks, setRemarks] = useState('');
	const [errors, setErrors] = useState<DispatchFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [submitted, setSubmitted] = useState<Handover | null>(null);
	const [vehiclePickSearch, setVehiclePickSearch] = useState('');
	const createHandover = useCreateHandover();
	const vehiclesQuery = useVehicles({});
	const locationsQuery = useLocations();
	const isPending = createHandover.isPending;

	const vehicles = useMemo(() => vehiclesQuery.data?.vehicles ?? [], [vehiclesQuery.data]);
	const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data]);
	const parsedVehicleIdentifier = parseDispatchVehicleIdentifier(vehicleIdentifier);
	const matchedVehicle =
		parsedVehicleIdentifier === null
			? undefined
			: vehicles.find((vehicle) =>
					parsedVehicleIdentifier.kind === 'vehicleId'
						? vehicle.id === parsedVehicleIdentifier.value
						: vehicle.registrationNumber?.toUpperCase() ===
							parsedVehicleIdentifier.value,
				);
	const isLocationEmployee =
		employee?.role === 'WAREHOUSE_EMPLOYEE' ||
		employee?.role === 'WORKSHOP_EMPLOYEE' ||
		employee?.role === 'SHOWROOM_EMPLOYEE';
	const sourceLocationId =
		matchedVehicle?.currentLocationId ??
		(isLocationEmployee ? (employee?.locationId ?? null) : null);
	const destinations = useMemo(
		() => getEligibleDestinations(locations, sourceLocationId),
		[locations, sourceLocationId],
	);
	const selectedDestination = locations.find((location) => location.id === destinationId);
	const eligibleVehicles = useMemo(
		() => vehicles.filter((vehicle) => isDispatchEligibleVehicle(vehicle, employee)),
		[vehicles, employee],
	);
	const pickedVehicles = useMemo(() => {
		const search = vehiclePickSearch.trim().toLowerCase();
		const filtered = search
			? eligibleVehicles.filter((vehicle) =>
					[
						vehicle.brand,
						vehicle.model,
						vehicle.vehicleCode,
						vehicle.registrationNumber ?? '',
					]
						.join(' ')
						.toLowerCase()
						.includes(search),
				)
			: eligibleVehicles;
		return filtered.slice(0, PICKER_ROW_LIMIT);
	}, [eligibleVehicles, vehiclePickSearch]);
	const sourceLocationName = sourceLocationId
		? (locations.find((location) => location.id === sourceLocationId)?.name ?? sourceLocationId)
		: undefined;

	function clearFieldError(field: keyof DispatchFieldErrors) {
		setSubmitError(undefined);
		setErrors((current) => {
			if (current[field] === undefined) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function handleSubmit() {
		if (isPending) {
			return;
		}
		setSubmitError(undefined);
		const result = buildCreateHandoverRequest(
			{
				vehicleIdentifier,
				destinationLocationId: destinationId,
				medium,
				runnerId,
				logisticServiceVehicleNumber,
				remarks,
			},
			{ sourceLocationId },
		);
		if (!result.ok) {
			setErrors(result.errors);
			return;
		}
		setErrors({});
		createHandover.mutate(result.data, {
			onSuccess: (handover) => {
				setSubmitted(handover);
				setVehicleIdentifier('');
				setDestinationId('');
				setRunnerId('');
				setRunnerLabel(undefined);
				setLogisticServiceVehicleNumber('');
				setRemarks('');
				vehiclesQuery.refetch().catch(() => undefined);
			},
			onError: (error) => {
				setSubmitError(
					isCustodyExpiryError(error)
						? `${getDispatchErrorMessage(error)} Refresh the vehicle list before dispatching again.`
						: getDispatchErrorMessage(error),
				);
			},
		});
	}

	function resetForAnotherDispatch() {
		setSubmitted(null);
		setSubmitError(undefined);
		setErrors({});
	}

	if (employee === null) {
		return null;
	}

	const canPickRunner = canViewEmployees(employee.role);

	return (
		<KeyboardAvoidingView
			style={styles.screen}
			behavior={Platform.OS === 'ios' ? 'padding' : undefined}
		>
			<ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
				<View>
					<Text style={styles.eyebrow}>Custody</Text>
					<Text style={styles.pageTitle} accessibilityRole="header">
						Dispatch a vehicle
					</Text>
					<Text style={styles.pageSubtitle}>
						Scan the bike QR, choose where it goes, and send it with a runner or a
						logistic service. The vehicle stays put until the assigned pickup or arrival
						is scanned.
					</Text>
				</View>

				{submitted !== null && (
					<View style={styles.successCard} accessibilityRole="alert">
						<Text style={styles.successTitle}>
							{submitted.medium === 'RUNNER'
								? 'Waiting for the runner pickup'
								: 'Vehicle in transit with logistic service'}
						</Text>
						{submitted.medium === 'RUNNER' ? (
							<Text style={styles.successText}>
								Ask the runner to scan the bike QR within{' '}
								{HANDOVER_TTL_SECONDS / 60} minutes. Vehicle custody and location
								are unchanged until pickup.
								{submitted.expiresAt
									? ` Expires at ${formatDateTime(submitted.expiresAt)}.`
									: ''}
							</Text>
						) : (
							<Text style={styles.successText}>
								The vehicle is marked in transit via logistic service{' '}
								{submitted.logisticServiceVehicleNumber ?? ''}. Destination staff
								must scan the bike QR to accept it — there is no expiry for logistic
								handovers.
							</Text>
						)}
						{submitted.expiresAt ? (
							<Text style={styles.successText}>
								Time left: <ExpiryCountdown expiresAt={submitted.expiresAt} />
							</Text>
						) : null}
						<Pressable
							onPress={resetForAnotherDispatch}
							accessibilityRole="button"
							accessibilityLabel="Dispatch another vehicle"
							style={({ pressed }) => [
								styles.secondaryButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.secondaryButtonText}>Dispatch another vehicle</Text>
						</Pressable>
					</View>
				)}

				{submitted === null && (
					<>
						{submittedErrorBanner(submitError)}

						<View style={styles.card}>
							<Text style={styles.sectionTitle}>1. Vehicle</Text>
							<Text style={styles.hintText}>
								Scan the vehicle QR, enter its UUID or RC number, or pick a vehicle
								below.
							</Text>
							<QrScannerField
								label="Vehicle QR / RC number"
								value={vehicleIdentifier}
								onChange={(value) => {
									setVehicleIdentifier(value);
									clearFieldError('vehicleIdentifier');
								}}
								error={errors.vehicleIdentifier}
								hint="Scan the bike QR, paste the UUID payload, or enter the RC number (letters and digits only)."
								placeholder="Vehicle QR UUID or RC number"
								disabled={isPending}
							/>
							{matchedVehicle ? (
								<View>
									<Text style={styles.optionTitle}>
										{getVehicleName(matchedVehicle)}
									</Text>
									<Text style={styles.optionSub}>
										{matchedVehicle.vehicleCode} ·{' '}
										{VEHICLE_STATUS_LABELS[matchedVehicle.status]} · currently
										at{' '}
										{matchedVehicle.currentLocationName ??
											'an unknown location'}
									</Text>
								</View>
							) : parsedVehicleIdentifier !== null && !vehiclesQuery.isLoading ? (
								<Text style={styles.hintText} accessibilityLiveRegion="polite">
									This vehicle is not in your eligible list. The server will
									validate it when you dispatch.
								</Text>
							) : null}

							<Text style={styles.label}>Pick an eligible vehicle (optional)</Text>
							<TextInput
								style={styles.input}
								value={vehiclePickSearch}
								onChangeText={setVehiclePickSearch}
								placeholder="Filter by name, code, or registration…"
								placeholderTextColor={colors.placeholder}
								autoCapitalize="none"
								autoCorrect={false}
								editable={!isPending && !vehiclesQuery.isLoading}
								accessibilityLabel="Filter eligible vehicles"
							/>
							{vehiclesQuery.isLoading ? (
								<View
									style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}
								>
									<ActivityIndicator size="small" color={colors.accent} />
									<Text style={styles.hintText}>Loading vehicles…</Text>
								</View>
							) : vehiclesQuery.isError && vehiclesQuery.data === undefined ? (
								<View style={styles.errorBanner} accessibilityRole="alert">
									<Text style={styles.errorBannerText}>
										{getVehicleListErrorMessage(vehiclesQuery.error)}
									</Text>
									<Pressable
										onPress={() => {
											vehiclesQuery.refetch().catch(() => undefined);
										}}
										accessibilityRole="button"
										accessibilityLabel="Retry loading vehicles"
										hitSlop={8}
									>
										<Text style={styles.bannerAction}>Retry</Text>
									</Pressable>
								</View>
							) : pickedVehicles.length === 0 ? (
								<Text style={styles.hintText}>
									No eligible vehicles to pick from.
								</Text>
							) : (
								pickedVehicles.map((vehicle) => {
									const selected = vehicle.id === matchedVehicle?.id;
									return (
										<Pressable
											key={vehicle.id}
											onPress={() => {
												setVehicleIdentifier(vehicle.id);
												clearFieldError('vehicleIdentifier');
											}}
											disabled={isPending}
											accessibilityRole="button"
											accessibilityLabel={`Select vehicle ${getVehicleName(vehicle)}`}
											accessibilityState={{ selected, disabled: isPending }}
											style={({ pressed }) => [
												styles.optionRow,
												selected && styles.optionRowSelected,
												pressed && !isPending && styles.pressed,
											]}
										>
											<Text style={styles.optionTitle}>
												{getVehicleName(vehicle)} ({vehicle.vehicleCode})
											</Text>
											<Text style={styles.optionSub}>
												{vehicle.currentLocationName ?? 'At a location'} ·{' '}
												{VEHICLE_STATUS_LABELS[vehicle.status]}
											</Text>
										</Pressable>
									);
								})
							)}
						</View>

						<View style={styles.card}>
							<Text style={styles.sectionTitle}>2. Destination</Text>
							<Text style={styles.hintText}>
								Active locations other than customer sites. The vehicle's current
								location is excluded.
							</Text>
							{locationsQuery.isLoading ? (
								<View
									style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}
								>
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
									const selected = location.id === destinationId;
									return (
										<Pressable
											key={location.id}
											onPress={() => {
												setDestinationId(location.id);
												clearFieldError('destinationLocationId');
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
							{errors.destinationLocationId ? (
								<Text style={styles.inlineError} accessibilityRole="alert">
									{errors.destinationLocationId}
								</Text>
							) : null}
						</View>

						<View style={styles.card}>
							<Text style={styles.sectionTitle}>3. Transport</Text>
							<Text style={styles.hintText}>
								Runners pick up by scanning the bike QR. Logistic service vehicles
								go straight into transit.
							</Text>
							<View style={{ flexDirection: 'row', gap: 10 }}>
								{(['RUNNER', 'LOGISTIC_SERVICE'] as const).map((option) => {
									const selected = medium === option;
									return (
										<Pressable
											key={option}
											onPress={() => {
												setMedium(option);
												clearFieldError('medium');
												setErrors((current) => ({
													...current,
													runnerId: undefined,
													logisticServiceVehicleNumber: undefined,
												}));
											}}
											disabled={isPending}
											accessibilityRole="button"
											accessibilityLabel={`Transport by ${HANDOVER_MEDIUM_LABELS[option]}`}
											accessibilityState={{ selected, disabled: isPending }}
											style={({ pressed }) => [
												styles.mediumCard,
												selected && styles.mediumCardSelected,
												pressed && !isPending && styles.pressed,
											]}
										>
											<Text style={styles.mediumTitle}>
												{HANDOVER_MEDIUM_LABELS[option]}
											</Text>
											<Text style={styles.mediumSub}>
												{option === 'RUNNER'
													? `Pickup scan within ${HANDOVER_TTL_SECONDS / 60} minutes`
													: 'In transit immediately, no expiry'}
											</Text>
										</Pressable>
									);
								})}
							</View>
							{errors.medium ? (
								<Text style={styles.inlineError} accessibilityRole="alert">
									{errors.medium}
								</Text>
							) : null}

							{medium === 'RUNNER' ? (
								<>
									{canPickRunner && (
										<RunnerDirectoryPicker
											value={runnerId}
											onSelect={(id, label) => {
												setRunnerId(id);
												setRunnerLabel(label);
												clearFieldError('runnerId');
											}}
										/>
									)}
									<QrScannerField
										label="Runner QR"
										value={runnerId}
										onChange={(value) => {
											setRunnerId(value);
											setRunnerLabel(undefined);
											clearFieldError('runnerId');
										}}
										error={errors.runnerId}
										hint={
											canPickRunner
												? 'Scan the runner QR, or pick a runner from the directory above.'
												: 'Scan the runner QR badge or paste the runner ID. The employee directory is not available for your role.'
										}
										placeholder="Runner ID (UUID)"
										disabled={isPending}
									/>
									{runnerLabel ? (
										<Text
											style={styles.sectionText}
											accessibilityLiveRegion="polite"
										>
											Runner: {runnerLabel}
										</Text>
									) : normalizeScannedId(runnerId) !== null ? (
										<Text
											style={styles.sectionText}
											accessibilityLiveRegion="polite"
										>
											Runner ID:{' '}
											<Text style={styles.mono}>
												{normalizeScannedId(runnerId)}
											</Text>
										</Text>
									) : null}
								</>
							) : (
								<View style={{ gap: 6 }}>
									<Text style={styles.label}>
										Logistic service vehicle number
									</Text>
									<TextInput
										style={[
											styles.input,
											errors.logisticServiceVehicleNumber !== undefined &&
												styles.inputError,
										]}
										value={logisticServiceVehicleNumber}
										onChangeText={(value) => {
											setLogisticServiceVehicleNumber(value);
											clearFieldError('logisticServiceVehicleNumber');
										}}
										maxLength={LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH}
										placeholder="e.g. DL-01-AB-1234"
										placeholderTextColor={colors.placeholder}
										autoCapitalize="characters"
										autoCorrect={false}
										editable={!isPending}
										accessibilityLabel="Logistic service vehicle number"
									/>
									{errors.logisticServiceVehicleNumber ? (
										<Text style={styles.inlineError} accessibilityRole="alert">
											{errors.logisticServiceVehicleNumber}
										</Text>
									) : (
										<Text style={styles.hintText}>
											Number of the logistic service vehicle carrying this
											bike (1–{LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH}{' '}
											characters).
										</Text>
									)}
								</View>
							)}

							<View style={{ gap: 6 }}>
								<Text style={styles.label}>Remarks (optional)</Text>
								<TextInput
									style={[
										styles.input,
										styles.inputMultiline,
										errors.remarks !== undefined && styles.inputError,
									]}
									value={remarks}
									onChangeText={(value) => {
										setRemarks(value);
										clearFieldError('remarks');
									}}
									maxLength={HANDOVER_REMARKS_MAX_LENGTH}
									multiline
									placeholder="Optional note for the receiver"
									placeholderTextColor={colors.placeholder}
									editable={!isPending}
									accessibilityLabel="Remarks (optional)"
								/>
								{errors.remarks ? (
									<Text style={styles.inlineError} accessibilityRole="alert">
										{errors.remarks}
									</Text>
								) : (
									<Text style={styles.hintText}>
										{remarks.length}/{HANDOVER_REMARKS_MAX_LENGTH}
									</Text>
								)}
							</View>
						</View>

						<View style={styles.card}>
							<Text style={styles.sectionTitle}>4. Confirm dispatch</Text>
							<View style={styles.summaryBlock}>
								<Text style={styles.summaryLabel}>Vehicle</Text>
								<Text style={styles.summaryValue}>
									{matchedVehicle
										? `${getVehicleName(matchedVehicle)} (${matchedVehicle.vehicleCode})`
										: parsedVehicleIdentifier === null
											? '—'
											: parsedVehicleIdentifier.kind === 'registrationNumber'
												? `RC ${parsedVehicleIdentifier.value}`
												: parsedVehicleIdentifier.value}
								</Text>
							</View>
							<View style={styles.summaryBlock}>
								<Text style={styles.summaryLabel}>From</Text>
								<Text style={styles.summaryValue}>{sourceLocationName ?? '—'}</Text>
							</View>
							<View style={styles.summaryBlock}>
								<Text style={styles.summaryLabel}>Destination</Text>
								<Text style={styles.summaryValue}>
									{selectedDestination
										? `${selectedDestination.name} (${selectedDestination.code})`
										: '—'}
								</Text>
							</View>
							<View style={styles.summaryBlock}>
								<Text style={styles.summaryLabel}>Transport</Text>
								<Text style={styles.summaryValue}>
									{HANDOVER_MEDIUM_LABELS[medium]}
								</Text>
							</View>
							{medium === 'RUNNER' ? (
								<View style={styles.summaryBlock}>
									<Text style={styles.summaryLabel}>Runner</Text>
									<Text style={styles.summaryValue}>
										{runnerLabel ?? normalizeScannedId(runnerId) ?? '—'}
									</Text>
								</View>
							) : (
								<View style={styles.summaryBlock}>
									<Text style={styles.summaryLabel}>Logistic vehicle</Text>
									<Text style={styles.summaryValue}>
										{logisticServiceVehicleNumber.trim() || '—'}
									</Text>
								</View>
							)}
							<Pressable
								onPress={handleSubmit}
								disabled={isPending}
								accessibilityRole="button"
								accessibilityLabel="Confirm dispatch"
								accessibilityState={{ disabled: isPending, busy: isPending }}
								style={({ pressed }) => [
									styles.primaryButton,
									isPending && styles.disabledButton,
									pressed && !isPending && styles.pressed,
								]}
							>
								{isPending && (
									<ActivityIndicator size="small" color={colors.accentText} />
								)}
								<Text style={styles.primaryButtonText}>
									{isPending ? 'Dispatching…' : 'Confirm dispatch'}
								</Text>
							</Pressable>
						</View>
					</>
				)}
			</ScrollView>
		</KeyboardAvoidingView>
	);

	function submittedErrorBanner(message: string | undefined) {
		if (message === undefined) {
			return null;
		}
		return (
			<View
				style={styles.errorBanner}
				accessibilityRole="alert"
				accessibilityLiveRegion="polite"
			>
				<Text style={styles.errorBannerText}>{message}</Text>
			</View>
		);
	}
}

/**
 * Directory runner picker for ADMIN/OM sessions only. It is mounted
 * conditionally so location-employee sessions never call GET /employees.
 */
function RunnerDirectoryPicker({
	value,
	onSelect,
}: {
	value: string;
	onSelect: (id: string, label: string) => void;
}) {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const [searchInput, setSearchInput] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const employeesQuery = useEmployees(debouncedSearch ? { search: debouncedSearch } : {});
	const runners = (employeesQuery.data?.employees ?? [])
		.filter((item) => item.role === 'RUNNER' && item.isActive)
		.slice(0, PICKER_ROW_LIMIT);

	return (
		<View style={{ gap: 8 }}>
			<Text style={styles.label}>Choose a runner (optional)</Text>
			<TextInput
				style={styles.input}
				value={searchInput}
				onChangeText={setSearchInput}
				placeholder="Search runners by name or email…"
				placeholderTextColor={colors.placeholder}
				autoCapitalize="none"
				autoCorrect={false}
				accessibilityLabel="Search runners"
			/>
			{employeesQuery.isLoading ? (
				<View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
					<ActivityIndicator size="small" color={colors.accent} />
					<Text style={styles.hintText}>Loading runners…</Text>
				</View>
			) : employeesQuery.isError && employeesQuery.data === undefined ? (
				<Text style={styles.inlineError} accessibilityRole="alert">
					Runner directory unavailable. Scan the runner QR instead.
				</Text>
			) : runners.length === 0 ? (
				<Text style={styles.hintText}>No active runners found.</Text>
			) : (
				runners.map((runner) => {
					const selected = runner.id === value;
					return (
						<Pressable
							key={runner.id}
							onPress={() =>
								onSelect(runner.id, `${runner.name} (${runner.employeeCode})`)
							}
							accessibilityRole="button"
							accessibilityLabel={`Select runner ${runner.name}`}
							accessibilityState={{ selected }}
							style={({ pressed }) => [
								styles.optionRow,
								selected && styles.optionRowSelected,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.optionTitle}>{runner.name}</Text>
							<Text style={styles.optionSub}>
								{runner.employeeCode} · {runner.email}
							</Text>
						</Pressable>
					);
				})
			)}
		</View>
	);
}
