import {
	type CreateVehicleFieldErrors,
	type CreateVehicleFormValues,
	EMPTY_CREATE_VEHICLE_FORM,
	type LocationListItem,
	parseCreateVehicleForm,
	VEHICLE_FORM_LIMITS,
	VEHICLE_STATUS_LABELS,
	VEHICLE_STATUSES,
	type VehicleListItem,
} from '@vcm/shared/contracts';
import { type ReactNode, useRef, useState } from 'react';
import {
	ActivityIndicator,
	KeyboardAvoidingView,
	Modal,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	type TextInputInstance,
	View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/theme-provider';
import { useCreateVehicle } from '../hooks/use-create-vehicle';
import { getCreateVehicleErrorMessage } from '../services/vehicle.service';

interface CreateVehicleModalProps {
	locations: LocationListItem[];
	isLocationsLoading: boolean;
	locationsError: string | undefined;
	onRetryLocations: () => void;
	onClose: () => void;
	onCreated: (vehicle: VehicleListItem) => void;
}

type TextFieldKey =
	| 'vehicleCode'
	| 'chassisNumber'
	| 'engineNumber'
	| 'registrationNumber'
	| 'brand'
	| 'model'
	| 'variant'
	| 'color';

export function CreateVehicleModal({
	locations,
	isLocationsLoading,
	locationsError,
	onRetryLocations,
	onClose,
	onCreated,
}: CreateVehicleModalProps) {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const [values, setValues] = useState<CreateVehicleFormValues>({ ...EMPTY_CREATE_VEHICLE_FORM });
	const [errors, setErrors] = useState<CreateVehicleFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
	const [isLocationMenuOpen, setIsLocationMenuOpen] = useState(false);
	const refs = {
		vehicleCode: useRef<TextInputInstance>(null),
		chassisNumber: useRef<TextInputInstance>(null),
		engineNumber: useRef<TextInputInstance>(null),
		registrationNumber: useRef<TextInputInstance>(null),
		brand: useRef<TextInputInstance>(null),
		model: useRef<TextInputInstance>(null),
		variant: useRef<TextInputInstance>(null),
		color: useRef<TextInputInstance>(null),
	};
	const createVehicle = useCreateVehicle();
	const activeLocations = locations.filter((location) => location.isActive);
	const selectedLocation = activeLocations.find(
		(location) => location.id === values.procurementLocationId,
	);
	const isSubmitDisabled =
		createVehicle.isPending || isLocationsLoading || activeLocations.length === 0;

	function updateField<K extends keyof CreateVehicleFormValues>(
		field: K,
		value: CreateVehicleFormValues[K],
	) {
		setValues((current) => ({ ...current, [field]: value }));
		setSubmitError(undefined);
		setErrors((current) => {
			if (current[field] === undefined) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function focusFirstError(fieldErrors: CreateVehicleFieldErrors) {
		const order: TextFieldKey[] = [
			'vehicleCode',
			'chassisNumber',
			'engineNumber',
			'registrationNumber',
			'brand',
			'model',
			'variant',
			'color',
		];
		for (const field of order) {
			if (fieldErrors[field] !== undefined) {
				refs[field].current?.focus();
				return;
			}
		}
	}

	function handleSubmit() {
		if (createVehicle.isPending) return;
		setSubmitError(undefined);
		const result = parseCreateVehicleForm(values);
		if (!result.ok) {
			setErrors(result.errors);
			focusFirstError(result.errors);
			return;
		}
		setErrors({});
		createVehicle.mutate(result.data, {
			onSuccess: (vehicle) => onCreated(vehicle),
			onError: (error) => setSubmitError(getCreateVehicleErrorMessage(error)),
		});
	}

	function handleClose() {
		if (!createVehicle.isPending) onClose();
	}

	return (
		<Modal
			visible
			animationType="slide"
			transparent
			statusBarTranslucent
			onRequestClose={handleClose}
		>
			<KeyboardAvoidingView
				style={styles.overlay}
				behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
			>
				<Pressable
					style={styles.backdrop}
					onPress={handleClose}
					accessible={false}
					disabled={createVehicle.isPending}
				/>
				<View style={styles.sheet} accessibilityViewIsModal>
					<SafeAreaView edges={['bottom']} style={styles.sheetSafe}>
						<View style={styles.sheetHeader}>
							<View style={styles.sheetTitleBlock}>
								<Text style={styles.eyebrow}>Inventory</Text>
								<Text style={styles.sheetTitle} accessibilityRole="header">
									Add vehicle
								</Text>
								<Text style={styles.sheetSubtitle}>
									Register a vehicle with its identifiers and procurement
									location.
								</Text>
							</View>
							<Pressable
								onPress={handleClose}
								disabled={createVehicle.isPending}
								accessibilityRole="button"
								accessibilityLabel="Close add vehicle dialog"
								hitSlop={8}
								style={({ pressed }) => [
									styles.closeButton,
									pressed && styles.pressed,
									createVehicle.isPending && styles.disabled,
								]}
							>
								<Text style={styles.closeButtonText}>×</Text>
							</Pressable>
						</View>

						<ScrollView
							style={styles.formScroll}
							contentContainerStyle={styles.formContent}
							keyboardShouldPersistTaps="handled"
							showsVerticalScrollIndicator={false}
						>
							{submitError !== undefined && (
								<View
									style={styles.errorBanner}
									accessibilityRole="alert"
									accessibilityLiveRegion="polite"
								>
									<Text style={styles.errorBannerText}>{submitError}</Text>
								</View>
							)}

							<InputField
								label="Vehicle code"
								error={errors.vehicleCode}
								hint="Use format VEH-001."
							>
								<TextInput
									ref={refs.vehicleCode}
									style={[
										styles.input,
										errors.vehicleCode !== undefined && styles.inputError,
									]}
									value={values.vehicleCode}
									onChangeText={(v) => updateField('vehicleCode', v)}
									placeholder="VEH-001"
									placeholderTextColor={colors.placeholder}
									autoCapitalize="characters"
									autoCorrect={false}
									autoComplete="off"
									maxLength={VEHICLE_FORM_LIMITS.vehicleCodeMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Vehicle code"
								/>
							</InputField>

							<InputField label="Chassis number" error={errors.chassisNumber}>
								<TextInput
									ref={refs.chassisNumber}
									style={[
										styles.input,
										errors.chassisNumber !== undefined && styles.inputError,
									]}
									value={values.chassisNumber}
									onChangeText={(v) => updateField('chassisNumber', v)}
									placeholder="Chassis number"
									placeholderTextColor={colors.placeholder}
									autoCapitalize="characters"
									autoCorrect={false}
									autoComplete="off"
									maxLength={VEHICLE_FORM_LIMITS.chassisNumberMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Chassis number"
								/>
							</InputField>

							<InputField label="Engine number" error={errors.engineNumber} optional>
								<TextInput
									ref={refs.engineNumber}
									style={[
										styles.input,
										errors.engineNumber !== undefined && styles.inputError,
									]}
									value={values.engineNumber}
									onChangeText={(v) => updateField('engineNumber', v)}
									placeholder="Engine number"
									placeholderTextColor={colors.placeholder}
									autoCapitalize="characters"
									autoCorrect={false}
									autoComplete="off"
									maxLength={VEHICLE_FORM_LIMITS.engineNumberMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Engine number"
								/>
							</InputField>

							<InputField
								label="Registration number"
								error={errors.registrationNumber}
								optional
							>
								<TextInput
									ref={refs.registrationNumber}
									style={[
										styles.input,
										errors.registrationNumber !== undefined &&
											styles.inputError,
									]}
									value={values.registrationNumber}
									onChangeText={(v) => updateField('registrationNumber', v)}
									placeholder="e.g. KA01AB1234"
									placeholderTextColor={colors.placeholder}
									autoCapitalize="characters"
									autoCorrect={false}
									autoComplete="off"
									maxLength={VEHICLE_FORM_LIMITS.registrationNumberMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Registration number"
								/>
							</InputField>

							<InputField label="Brand" error={errors.brand}>
								<TextInput
									ref={refs.brand}
									style={[
										styles.input,
										errors.brand !== undefined && styles.inputError,
									]}
									value={values.brand}
									onChangeText={(v) => updateField('brand', v)}
									placeholder="e.g. Honda"
									placeholderTextColor={colors.placeholder}
									autoCorrect={false}
									maxLength={VEHICLE_FORM_LIMITS.brandMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Brand"
								/>
							</InputField>

							<InputField label="Model" error={errors.model}>
								<TextInput
									ref={refs.model}
									style={[
										styles.input,
										errors.model !== undefined && styles.inputError,
									]}
									value={values.model}
									onChangeText={(v) => updateField('model', v)}
									placeholder="e.g. Activa"
									placeholderTextColor={colors.placeholder}
									autoCorrect={false}
									maxLength={VEHICLE_FORM_LIMITS.modelMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Model"
								/>
							</InputField>

							<InputField label="Variant" error={errors.variant} optional>
								<TextInput
									ref={refs.variant}
									style={[
										styles.input,
										errors.variant !== undefined && styles.inputError,
									]}
									value={values.variant}
									onChangeText={(v) => updateField('variant', v)}
									placeholder="e.g. 6G DLX"
									placeholderTextColor={colors.placeholder}
									autoCorrect={false}
									maxLength={VEHICLE_FORM_LIMITS.variantMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Variant"
								/>
							</InputField>

							<InputField label="Color" error={errors.color} optional>
								<TextInput
									ref={refs.color}
									style={[
										styles.input,
										errors.color !== undefined && styles.inputError,
									]}
									value={values.color}
									onChangeText={(v) => updateField('color', v)}
									placeholder="e.g. Black"
									placeholderTextColor={colors.placeholder}
									autoCorrect={false}
									maxLength={VEHICLE_FORM_LIMITS.colorMaxLength}
									editable={!createVehicle.isPending}
									accessibilityLabel="Color"
								/>
							</InputField>

							<View style={styles.field}>
								<Text style={styles.label}>Status</Text>
								<Pressable
									onPress={() => {
										if (!createVehicle.isPending) {
											setIsLocationMenuOpen(false);
											setIsStatusMenuOpen((c) => !c);
										}
									}}
									disabled={createVehicle.isPending}
									accessibilityRole="button"
									accessibilityLabel="Select status"
									accessibilityState={{ expanded: isStatusMenuOpen }}
									style={({ pressed }) => [
										styles.dropdownTrigger,
										errors.status !== undefined && styles.inputError,
										pressed && !createVehicle.isPending && styles.pressed,
										createVehicle.isPending && styles.disabled,
									]}
								>
									<Text style={styles.dropdownValue}>
										{VEHICLE_STATUS_LABELS[values.status]}
									</Text>
									<Text style={styles.dropdownChevron}>
										{isStatusMenuOpen ? '▲' : '▼'}
									</Text>
								</Pressable>
								{isStatusMenuOpen && (
									<View style={styles.dropdownMenu}>
										{VEHICLE_STATUSES.map((status) => {
											const selected = values.status === status;
											return (
												<Pressable
													key={status}
													onPress={() => {
														updateField('status', status);
														setIsStatusMenuOpen(false);
													}}
													accessibilityRole="radio"
													accessibilityState={{ selected }}
													style={({ pressed }) => [
														styles.dropdownOption,
														selected && styles.dropdownOptionSelected,
														pressed && styles.pressed,
													]}
												>
													<Text
														style={[
															styles.dropdownOptionLabel,
															selected &&
																styles.dropdownOptionLabelSelected,
														]}
													>
														{VEHICLE_STATUS_LABELS[status]}
													</Text>
												</Pressable>
											);
										})}
									</View>
								)}
								{errors.status !== undefined && (
									<Text style={styles.inlineError}>{errors.status}</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>Procurement location</Text>
								<Pressable
									onPress={() => {
										if (
											!createVehicle.isPending &&
											!isLocationsLoading &&
											!locationsError
										) {
											setIsStatusMenuOpen(false);
											setIsLocationMenuOpen((c) => !c);
										}
									}}
									disabled={
										createVehicle.isPending ||
										isLocationsLoading ||
										locationsError !== undefined
									}
									accessibilityRole="button"
									accessibilityLabel="Select procurement location"
									accessibilityState={{
										expanded: isLocationMenuOpen,
										disabled:
											createVehicle.isPending ||
											isLocationsLoading ||
											locationsError !== undefined,
									}}
									style={({ pressed }) => [
										styles.dropdownTrigger,
										errors.procurementLocationId !== undefined &&
											styles.inputError,
										pressed &&
											!createVehicle.isPending &&
											!isLocationsLoading &&
											!locationsError &&
											styles.pressed,
										(createVehicle.isPending ||
											isLocationsLoading ||
											locationsError !== undefined) &&
											styles.disabled,
									]}
								>
									<Text
										style={[
											styles.dropdownValue,
											!selectedLocation && styles.dropdownPlaceholder,
										]}
									>
										{isLocationsLoading
											? 'Loading locations…'
											: locationsError
												? 'Locations unavailable'
												: selectedLocation
													? `${selectedLocation.name} (${selectedLocation.code})`
													: 'Select a location'}
									</Text>
									<Text style={styles.dropdownChevron}>
										{isLocationMenuOpen ? '▲' : '▼'}
									</Text>
								</Pressable>
								{isLocationMenuOpen && !isLocationsLoading && !locationsError && (
									<View style={styles.dropdownMenu}>
										{activeLocations.length === 0 ? (
											<Text style={styles.helperText}>
												No active locations available.
											</Text>
										) : (
											activeLocations.map((location) => {
												const selected =
													values.procurementLocationId === location.id;
												return (
													<Pressable
														key={location.id}
														onPress={() => {
															updateField(
																'procurementLocationId',
																location.id,
															);
															setIsLocationMenuOpen(false);
														}}
														accessibilityRole="radio"
														accessibilityState={{ selected }}
														style={({ pressed }) => [
															styles.dropdownOption,
															selected &&
																styles.dropdownOptionSelected,
															pressed && styles.pressed,
														]}
													>
														<Text
															style={[
																styles.dropdownOptionLabel,
																selected &&
																	styles.dropdownOptionLabelSelected,
															]}
														>
															{location.name}
														</Text>
														<Text style={styles.dropdownOptionHint}>
															{location.code}
														</Text>
													</Pressable>
												);
											})
										)}
									</View>
								)}
								{errors.procurementLocationId !== undefined ? (
									<Text style={styles.inlineError}>
										{errors.procurementLocationId}
									</Text>
								) : locationsError ? (
									<View style={styles.inlineErrorBanner}>
										<Text style={styles.inlineErrorBannerText}>
											{locationsError}
										</Text>
										<Pressable
											onPress={onRetryLocations}
											accessibilityRole="button"
											accessibilityLabel="Retry loading locations"
											hitSlop={8}
										>
											<Text style={styles.inlineErrorAction}>Retry</Text>
										</Pressable>
									</View>
								) : (
									<Text style={styles.helperText}>
										Where this vehicle was procured.
									</Text>
								)}
							</View>
						</ScrollView>

						<View style={styles.footer}>
							<Pressable
								onPress={handleClose}
								disabled={createVehicle.isPending}
								accessibilityRole="button"
								accessibilityLabel="Cancel"
								style={({ pressed }) => [
									styles.secondaryButton,
									pressed && styles.pressed,
									createEmployeeIsPendingStyle(createVehicle.isPending),
								]}
							>
								<Text style={styles.secondaryButtonText}>Cancel</Text>
							</Pressable>
							<Pressable
								onPress={handleSubmit}
								disabled={isSubmitDisabled}
								accessibilityRole="button"
								accessibilityLabel="Create vehicle"
								accessibilityState={{
									disabled: isSubmitDisabled,
									busy: createVehicle.isPending,
								}}
								style={({ pressed }) => [
									styles.primaryButton,
									pressed && !isSubmitDisabled && styles.pressed,
									isSubmitDisabled && styles.primaryButtonDisabled,
								]}
							>
								{createVehicle.isPending && (
									<ActivityIndicator size="small" color={colors.accentText} />
								)}
								<Text style={styles.primaryButtonText}>
									{createVehicle.isPending
										? 'Creating vehicle…'
										: 'Create vehicle'}
								</Text>
							</Pressable>
						</View>
					</SafeAreaView>
				</View>
			</KeyboardAvoidingView>
		</Modal>
	);
}

function createEmployeeIsPendingStyle(isPending: boolean) {
	return isPending ? { opacity: 0.6 } : undefined;
}

function InputField({
	label,
	error,
	hint,
	optional,
	children,
}: {
	label: string;
	error?: string;
	hint?: string;
	optional?: boolean;
	children: ReactNode;
}) {
	const { colors } = useTheme();
	return (
		<View style={{ gap: 6 }}>
			<Text style={{ color: colors.muted, fontSize: 14, fontWeight: '600' }}>
				{label}{' '}
				{optional ? (
					<Text style={{ color: colors.subtle, fontWeight: '400' }}>(optional)</Text>
				) : null}
			</Text>
			{children}
			{error ? (
				<Text style={{ color: colors.inlineError, fontSize: 12, lineHeight: 17 }}>
					{error}
				</Text>
			) : hint ? (
				<Text style={{ color: colors.subtle, fontSize: 12, lineHeight: 17 }}>{hint}</Text>
			) : null}
		</View>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		overlay: { flex: 1, justifyContent: 'flex-end' },
		backdrop: {
			position: 'absolute',
			top: 0,
			right: 0,
			bottom: 0,
			left: 0,
			backgroundColor: 'rgba(2, 6, 23, 0.55)',
		},
		sheet: {
			maxHeight: '92%',
			backgroundColor: colors.surface,
			borderTopLeftRadius: 28,
			borderTopRightRadius: 28,
			borderWidth: 1,
			borderColor: colors.border,
			borderBottomWidth: 0,
		},
		sheetSafe: { maxHeight: '100%' },
		sheetHeader: {
			flexDirection: 'row',
			alignItems: 'flex-start',
			gap: 12,
			paddingHorizontal: 20,
			paddingTop: 20,
			paddingBottom: 14,
			borderBottomWidth: 1,
			borderBottomColor: colors.border,
		},
		sheetTitleBlock: { flex: 1, gap: 4 },
		eyebrow: {
			color: colors.accent,
			fontSize: 11,
			fontWeight: '800',
			letterSpacing: 1.6,
			textTransform: 'uppercase',
		},
		sheetTitle: { color: colors.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.3 },
		sheetSubtitle: { color: colors.subtle, fontSize: 14, lineHeight: 20, marginTop: 2 },
		closeButton: {
			width: 40,
			height: 40,
			borderRadius: 20,
			borderWidth: 1,
			borderColor: colors.border,
			alignItems: 'center',
			justifyContent: 'center',
			backgroundColor: colors.surfaceSoft,
		},
		closeButtonText: { color: colors.muted, fontSize: 24, lineHeight: 26, fontWeight: '300' },
		formScroll: { flexGrow: 0 },
		formContent: { padding: 20, gap: 16 },
		errorBanner: {
			backgroundColor: colors.errorBackground,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			borderRadius: 14,
			paddingHorizontal: 14,
			paddingVertical: 12,
		},
		errorBannerText: { color: colors.errorText, fontSize: 13, lineHeight: 19 },
		field: { gap: 6 },
		label: { color: colors.muted, fontSize: 14, fontWeight: '600' },
		input: {
			minHeight: 48,
			borderWidth: 1,
			borderColor: colors.inputBorder,
			borderRadius: 12,
			paddingHorizontal: 14,
			paddingVertical: 12,
			fontSize: 15,
			color: colors.text,
			backgroundColor: colors.inputBackground,
		},
		inputError: { borderColor: colors.errorBorder },
		inlineError: { color: colors.inlineError, fontSize: 12, lineHeight: 17 },
		helperText: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
		dropdownTrigger: {
			minHeight: 48,
			borderWidth: 1,
			borderColor: colors.inputBorder,
			borderRadius: 12,
			paddingHorizontal: 14,
			paddingVertical: 12,
			backgroundColor: colors.inputBackground,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 12,
		},
		dropdownValue: { color: colors.text, fontSize: 15, flex: 1 },
		dropdownPlaceholder: { color: colors.placeholder },
		dropdownChevron: { color: colors.subtle, fontSize: 12 },
		dropdownMenu: {
			marginTop: 8,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 14,
			backgroundColor: colors.surfaceSoft,
			padding: 8,
			gap: 8,
		},
		dropdownOption: {
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			paddingHorizontal: 12,
			paddingVertical: 10,
			backgroundColor: colors.surface,
			gap: 2,
		},
		dropdownOptionSelected: {
			borderColor: colors.accent,
			backgroundColor: colors.inputBackground,
		},
		dropdownOptionLabel: { color: colors.text, fontSize: 14, fontWeight: '600' },
		dropdownOptionLabelSelected: { color: colors.accent },
		dropdownOptionHint: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
		inlineErrorBanner: {
			marginTop: 2,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 10,
			backgroundColor: colors.errorBackground,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			borderRadius: 10,
			paddingHorizontal: 12,
			paddingVertical: 10,
		},
		inlineErrorBannerText: { color: colors.errorText, fontSize: 12, lineHeight: 17, flex: 1 },
		inlineErrorAction: {
			color: colors.errorText,
			fontSize: 12,
			fontWeight: '700',
			textDecorationLine: 'underline',
		},
		footer: {
			flexDirection: 'row',
			gap: 12,
			paddingHorizontal: 20,
			paddingTop: 14,
			paddingBottom: 8,
			borderTopWidth: 1,
			borderTopColor: colors.border,
		},
		secondaryButton: {
			flex: 1,
			minHeight: 48,
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			alignItems: 'center',
			justifyContent: 'center',
			paddingHorizontal: 16,
		},
		secondaryButtonText: { color: colors.muted, fontSize: 15, fontWeight: '700' },
		primaryButton: {
			flex: 1,
			minHeight: 48,
			borderRadius: 12,
			backgroundColor: colors.accent,
			alignItems: 'center',
			justifyContent: 'center',
			flexDirection: 'row',
			gap: 8,
			paddingHorizontal: 16,
		},
		primaryButtonDisabled: { opacity: 0.6 },
		primaryButtonText: { color: colors.accentText, fontSize: 15, fontWeight: '700' },
		pressed: { opacity: 0.82 },
		disabled: { opacity: 0.6 },
	});
}
