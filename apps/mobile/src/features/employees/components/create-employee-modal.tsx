import {
	ASSIGNABLE_EMPLOYEE_ROLES,
	type CreateEmployeeFieldErrors,
	type CreateEmployeeFormValues,
	canAssignLocationTypeToRole,
	EMPLOYEE_FORM_LIMITS,
	EMPLOYEE_ROLE_DESCRIPTIONS,
	EMPLOYEE_ROLE_LABELS,
	EMPTY_CREATE_EMPLOYEE_FORM,
	type Employee,
	getAssignableEmployeeCodePrefix,
	isEmployeeLocationForbidden,
	isEmployeeLocationRequired,
	type LocationListItem,
	normalizeEmployeeCodeSuffix,
	parseCreateEmployeeForm,
} from '@vcm/shared/contracts';
import { type RefObject, useRef, useState } from 'react';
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
import { useCreateEmployee } from '../hooks/use-create-employee';
import { getCreateEmployeeErrorMessage } from '../services/employee.service';

interface CreateEmployeeModalProps {
	locations: LocationListItem[];
	isLocationsLoading: boolean;
	locationsError: string | undefined;
	onRetryLocations: () => void;
	onClose: () => void;
	onCreated: (employee: Employee) => void;
}

type TextFieldKey = 'employeeCodeSuffix' | 'name' | 'email' | 'phone' | 'password';

export function CreateEmployeeModal({
	locations,
	isLocationsLoading,
	locationsError,
	onRetryLocations,
	onClose,
	onCreated,
}: CreateEmployeeModalProps) {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const [values, setValues] = useState({ ...EMPTY_CREATE_EMPLOYEE_FORM });
	const [errors, setErrors] = useState<CreateEmployeeFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [showPassword, setShowPassword] = useState(false);
	const [isRoleMenuOpen, setIsRoleMenuOpen] = useState(false);
	const [isLocationMenuOpen, setIsLocationMenuOpen] = useState(false);
	const employeeCodeSuffixRef = useRef<TextInputInstance>(null);
	const nameRef = useRef<TextInputInstance>(null);
	const emailRef = useRef<TextInputInstance>(null);
	const phoneRef = useRef<TextInputInstance>(null);
	const passwordRef = useRef<TextInputInstance>(null);
	const createEmployee = useCreateEmployee();
	const selectedRole = values.role === '' ? null : values.role;
	const rolePrefix = selectedRole === null ? null : getAssignableEmployeeCodePrefix(selectedRole);
	const locationRequired = selectedRole !== null && isEmployeeLocationRequired(selectedRole);
	const locationForbidden = selectedRole !== null && isEmployeeLocationForbidden(selectedRole);
	const activeLocations = locations.filter((location) => {
		if (!location.isActive) return false;
		if (selectedRole === null) return true;
		return canAssignLocationTypeToRole(selectedRole, location.type);
	});
	const isSubmitDisabled =
		createEmployee.isPending ||
		selectedRole === null ||
		(isLocationsLoading && locationRequired) ||
		(locationRequired && activeLocations.length === 0);
	const selectedLocation = activeLocations.find((location) => location.id === values.locationId);
	const locationDisplayValue = locationForbidden
		? 'No location for runner'
		: selectedLocation
			? `${selectedLocation.name} (${selectedLocation.code})`
			: locationRequired
				? 'Select a location'
				: 'No location (optional)';

	function updateField(field: keyof typeof values, value: string) {
		setValues((current) => ({ ...current, [field]: value }));
		setSubmitError(undefined);
		setErrors((current) => {
			if (current[field] === undefined) {
				return current;
			}
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function focusFirstTextError(fieldErrors: CreateEmployeeFieldErrors) {
		const refs: Record<TextFieldKey, RefObject<TextInputInstance | null>> = {
			employeeCodeSuffix: employeeCodeSuffixRef,
			name: nameRef,
			email: emailRef,
			phone: phoneRef,
			password: passwordRef,
		};
		const order: TextFieldKey[] = ['employeeCodeSuffix', 'name', 'email', 'phone', 'password'];
		for (const field of order) {
			if (fieldErrors[field] !== undefined) {
				refs[field].current?.focus();
				return;
			}
		}
	}

	function handleRoleChange(nextRole: CreateEmployeeFormValues['role']) {
		setValues((current) => {
			const next = { ...current, role: nextRole };
			if (nextRole === '') {
				return { ...next, locationId: '' };
			}
			if (isEmployeeLocationForbidden(nextRole)) {
				return { ...next, locationId: '' };
			}
			if (current.locationId !== '') {
				const selectedLocation = locations.find(
					(location) => location.id === current.locationId,
				);
				if (
					selectedLocation === undefined ||
					!canAssignLocationTypeToRole(nextRole, selectedLocation.type)
				) {
					return { ...next, locationId: '' };
				}
			}
			return next;
		});
		setSubmitError(undefined);
		setIsLocationMenuOpen(false);
		// Role and location validation errors no longer apply after a role change.
		setErrors((current) => ({ ...current, role: undefined, locationId: undefined }));
	}

	function handleSubmit() {
		if (createEmployee.isPending) {
			return;
		}
		setSubmitError(undefined);
		const result = parseCreateEmployeeForm(values);
		if (!result.ok) {
			setErrors(result.errors);
			focusFirstTextError(result.errors);
			return;
		}

		setErrors({});
		createEmployee.mutate(result.data, {
			onSuccess: (employee) => {
				onCreated(employee);
			},
			onError: (error) => {
				setSubmitError(getCreateEmployeeErrorMessage(error));
			},
		});
	}

	function handleClose() {
		if (!createEmployee.isPending) {
			onClose();
		}
	}

	const selectedRoleDescription =
		values.role !== '' ? EMPLOYEE_ROLE_DESCRIPTIONS[values.role] : undefined;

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
					disabled={createEmployee.isPending}
				/>
				<View style={styles.sheet} accessibilityViewIsModal>
					<SafeAreaView edges={['bottom']} style={styles.sheetSafe}>
						<View style={styles.sheetHeader}>
							<View style={styles.sheetTitleBlock}>
								<Text style={styles.eyebrow}>Admin</Text>
								<Text style={styles.sheetTitle} accessibilityRole="header">
									Add employee
								</Text>
								<Text style={styles.sheetSubtitle}>
									Create an account and assign an operational role and location.
								</Text>
							</View>
							<Pressable
								onPress={handleClose}
								disabled={createEmployee.isPending}
								accessibilityRole="button"
								accessibilityLabel="Close add employee dialog"
								hitSlop={8}
								style={({ pressed }) => [
									styles.closeButton,
									pressed && styles.pressed,
									createEmployee.isPending && styles.disabled,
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

							<View style={styles.field}>
								<Text style={styles.label}>Employee code</Text>
								<View style={styles.codeRow}>
									<View style={styles.prefixBadge}>
										<Text style={styles.prefixBadgeText}>
											{rolePrefix ?? '—'}
										</Text>
									</View>
									<TextInput
										ref={employeeCodeSuffixRef}
										style={[
											styles.input,
											styles.codeSuffixInput,
											errors.employeeCodeSuffix !== undefined &&
												styles.inputError,
										]}
										value={values.employeeCodeSuffix}
										onChangeText={(value) =>
											updateField(
												'employeeCodeSuffix',
												normalizeEmployeeCodeSuffix(value).replace(
													/\D/g,
													'',
												),
											)
										}
										placeholder={rolePrefix ? '001' : 'Select a role first'}
										placeholderTextColor={colors.placeholder}
										keyboardType="number-pad"
										autoCorrect={false}
										autoComplete="off"
										maxLength={EMPLOYEE_FORM_LIMITS.employeeCodeSuffixMaxLength}
										returnKeyType="next"
										onSubmitEditing={() => nameRef.current?.focus()}
										editable={!createEmployee.isPending}
										accessibilityLabel="Employee code number"
									/>
								</View>
								{errors.employeeCodeSuffix !== undefined ? (
									<Text style={styles.inlineError}>
										{errors.employeeCodeSuffix}
									</Text>
								) : (
									<Text style={styles.helperText}>
										{rolePrefix
											? `Prefix ${rolePrefix}- is locked. Enter numbers only (e.g. 001).`
											: 'Select a role to set the employee code prefix.'}
									</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>Full name</Text>
								<TextInput
									ref={nameRef}
									style={[
										styles.input,
										errors.name !== undefined && styles.inputError,
									]}
									value={values.name}
									onChangeText={(value) => updateField('name', value)}
									placeholder="e.g. Priya Sharma"
									placeholderTextColor={colors.placeholder}
									autoCapitalize="words"
									autoComplete="name"
									textContentType="name"
									maxLength={EMPLOYEE_FORM_LIMITS.nameMaxLength}
									returnKeyType="next"
									onSubmitEditing={() => emailRef.current?.focus()}
									editable={!createEmployee.isPending}
									accessibilityLabel="Full name"
								/>
								{errors.name !== undefined && (
									<Text style={styles.inlineError}>{errors.name}</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>Email</Text>
								<TextInput
									ref={emailRef}
									style={[
										styles.input,
										errors.email !== undefined && styles.inputError,
									]}
									value={values.email}
									onChangeText={(value) => updateField('email', value)}
									placeholder="name@vcm.test"
									placeholderTextColor={colors.placeholder}
									keyboardType="email-address"
									autoCapitalize="none"
									autoCorrect={false}
									autoComplete="email"
									textContentType="emailAddress"
									maxLength={EMPLOYEE_FORM_LIMITS.emailMaxLength}
									returnKeyType="next"
									onSubmitEditing={() => phoneRef.current?.focus()}
									editable={!createEmployee.isPending}
									accessibilityLabel="Email"
								/>
								{errors.email !== undefined && (
									<Text style={styles.inlineError}>{errors.email}</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>
									Phone <Text style={styles.optional}>(optional)</Text>
								</Text>
								<TextInput
									ref={phoneRef}
									style={[
										styles.input,
										errors.phone !== undefined && styles.inputError,
									]}
									value={values.phone}
									onChangeText={(value) => updateField('phone', value)}
									placeholder="+91 98765 43210"
									placeholderTextColor={colors.placeholder}
									keyboardType="phone-pad"
									autoComplete="tel"
									textContentType="telephoneNumber"
									maxLength={EMPLOYEE_FORM_LIMITS.phoneMaxLength}
									returnKeyType="next"
									onSubmitEditing={() => passwordRef.current?.focus()}
									editable={!createEmployee.isPending}
									accessibilityLabel="Phone, optional"
								/>
								{errors.phone !== undefined && (
									<Text style={styles.inlineError}>{errors.phone}</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>Temporary password</Text>
								<View style={styles.passwordContainer}>
									<TextInput
										ref={passwordRef}
										style={[
											styles.input,
											styles.passwordInput,
											errors.password !== undefined && styles.inputError,
										]}
										value={values.password}
										onChangeText={(value) => updateField('password', value)}
										placeholder={`${EMPLOYEE_FORM_LIMITS.passwordMinLength}–${EMPLOYEE_FORM_LIMITS.passwordMaxLength} characters`}
										placeholderTextColor={colors.placeholder}
										secureTextEntry={!showPassword}
										autoCapitalize="none"
										autoCorrect={false}
										autoComplete="new-password"
										textContentType="newPassword"
										maxLength={EMPLOYEE_FORM_LIMITS.passwordMaxLength}
										returnKeyType="done"
										editable={!createEmployee.isPending}
										accessibilityLabel="Temporary password"
									/>
									<Pressable
										onPress={() => setShowPassword((visible) => !visible)}
										disabled={createEmployee.isPending}
										hitSlop={8}
										accessibilityRole="button"
										accessibilityLabel={
											showPassword ? 'Hide password' : 'Show password'
										}
										style={styles.passwordToggle}
									>
										<Text style={styles.passwordToggleText}>
											{showPassword ? 'Hide' : 'Show'}
										</Text>
									</Pressable>
								</View>
								{errors.password !== undefined ? (
									<Text style={styles.inlineError}>{errors.password}</Text>
								) : (
									<Text style={styles.helperText}>
										Share this password with the employee through a secure
										channel.
									</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>Role</Text>
								<Pressable
									onPress={() => setIsRoleMenuOpen((open) => !open)}
									disabled={createEmployee.isPending}
									accessibilityRole="button"
									accessibilityLabel="Select role"
									style={({ pressed }) => [
										styles.selectTrigger,
										errors.role !== undefined && styles.inputError,
										pressed && styles.pressed,
									]}
								>
									<Text
										style={[
											styles.selectTriggerText,
											selectedRole === null && styles.selectPlaceholder,
										]}
									>
										{selectedRole === null
											? 'Select a role'
											: `${EMPLOYEE_ROLE_LABELS[selectedRole]} (${getAssignableEmployeeCodePrefix(selectedRole)})`}
									</Text>
									<Text style={styles.selectChevron}>
										{isRoleMenuOpen ? '▲' : '▼'}
									</Text>
								</Pressable>
								{isRoleMenuOpen && (
									<View style={styles.optionList} accessibilityRole="radiogroup">
										{ASSIGNABLE_EMPLOYEE_ROLES.map((role) => {
											const selected = values.role === role;
											return (
												<Pressable
													key={role}
													onPress={() => {
														handleRoleChange(role);
														setIsRoleMenuOpen(false);
													}}
													disabled={createEmployee.isPending}
													accessibilityRole="radio"
													accessibilityLabel={`${EMPLOYEE_ROLE_LABELS[role]} (${getAssignableEmployeeCodePrefix(role)})`}
													accessibilityState={{
														selected,
														disabled: createEmployee.isPending,
													}}
													style={({ pressed }) => [
														styles.option,
														selected && styles.optionSelected,
														pressed && !selected && styles.pressed,
														createEmployee.isPending && styles.disabled,
													]}
												>
													<View
														style={[
															styles.radio,
															selected && styles.radioSelected,
														]}
													>
														{selected && (
															<View style={styles.radioDot} />
														)}
													</View>
													<View style={styles.optionText}>
														<Text
															style={[
																styles.optionLabel,
																selected &&
																	styles.optionLabelSelected,
															]}
														>
															{EMPLOYEE_ROLE_LABELS[role]} (
															{getAssignableEmployeeCodePrefix(role)})
														</Text>
														{selected &&
															selectedRoleDescription !==
																undefined && (
																<Text
																	style={styles.optionDescription}
																>
																	{selectedRoleDescription}
																</Text>
															)}
													</View>
												</Pressable>
											);
										})}
									</View>
								)}
								{errors.role !== undefined ? (
									<Text style={styles.inlineError}>{errors.role}</Text>
								) : (
									<Text style={styles.helperText}>
										{selectedRoleDescription ??
											'Choose the access level for this employee.'}
									</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>
									Primary location{' '}
									{selectedRole !== null && !locationRequired ? (
										<Text style={styles.optional}>(optional)</Text>
									) : null}
								</Text>
								<Pressable
									onPress={() => {
										if (locationForbidden) return;
										setIsLocationMenuOpen((open) => !open);
									}}
									disabled={
										createEmployee.isPending ||
										isLocationsLoading ||
										locationForbidden
									}
									accessibilityRole="button"
									accessibilityLabel="Select primary location"
									style={({ pressed }) => [
										styles.selectTrigger,
										errors.locationId !== undefined && styles.inputError,
										pressed && !locationForbidden && styles.pressed,
										(locationForbidden || isLocationsLoading) &&
											styles.disabled,
									]}
								>
									<Text
										style={[
											styles.selectTriggerText,
											(selectedLocation === undefined || locationForbidden) &&
											!locationRequired
												? styles.selectPlaceholder
												: undefined,
										]}
										numberOfLines={1}
									>
										{isLocationsLoading
											? 'Loading locations…'
											: locationDisplayValue}
									</Text>
									<Text style={styles.selectChevron}>
										{isLocationMenuOpen ? '▲' : '▼'}
									</Text>
								</Pressable>
								{isLocationMenuOpen && !locationForbidden && (
									<View style={styles.optionList} accessibilityRole="radiogroup">
										{!locationRequired && selectedRole !== null && (
											<Pressable
												onPress={() => {
													updateField('locationId', '');
													setIsLocationMenuOpen(false);
												}}
												accessibilityRole="radio"
												accessibilityLabel="No location"
												accessibilityState={{
													selected: values.locationId === '',
												}}
												style={({ pressed }) => [
													styles.option,
													values.locationId === '' &&
														styles.optionSelected,
													pressed &&
														values.locationId !== '' &&
														styles.pressed,
												]}
											>
												<View
													style={[
														styles.radio,
														values.locationId === '' &&
															styles.radioSelected,
													]}
												>
													{values.locationId === '' && (
														<View style={styles.radioDot} />
													)}
												</View>
												<View style={styles.optionText}>
													<Text
														style={[
															styles.optionLabel,
															values.locationId === '' &&
																styles.optionLabelSelected,
														]}
													>
														No location
													</Text>
													<Text style={styles.optionDescription}>
														Leave unassigned for now.
													</Text>
												</View>
											</Pressable>
										)}
										{activeLocations.map((location) => {
											const selected = values.locationId === location.id;
											return (
												<Pressable
													key={location.id}
													onPress={() => {
														updateField('locationId', location.id);
														setIsLocationMenuOpen(false);
													}}
													accessibilityRole="radio"
													accessibilityLabel={`${location.name} (${location.code})`}
													accessibilityState={{ selected }}
													style={({ pressed }) => [
														styles.option,
														selected && styles.optionSelected,
														pressed && !selected && styles.pressed,
													]}
												>
													<View
														style={[
															styles.radio,
															selected && styles.radioSelected,
														]}
													>
														{selected && (
															<View style={styles.radioDot} />
														)}
													</View>
													<View style={styles.optionText}>
														<Text
															style={[
																styles.optionLabel,
																selected &&
																	styles.optionLabelSelected,
															]}
														>
															{location.name}
														</Text>
														<Text style={styles.optionDescription}>
															{location.code} ·{' '}
															{location.type.replaceAll('_', ' ')}
														</Text>
													</View>
												</Pressable>
											);
										})}
										{activeLocations.length === 0 && (
											<Text style={styles.helperText}>
												{selectedRole === null
													? 'Select a role to see valid locations.'
													: 'No active locations match this role.'}
											</Text>
										)}
									</View>
								)}
								{locationsError !== undefined && !locationForbidden && (
									<View
										style={styles.inlineErrorBanner}
										accessibilityRole="alert"
									>
										<Text style={styles.errorBannerText}>{locationsError}</Text>
										<Pressable
											onPress={onRetryLocations}
											disabled={isLocationsLoading}
											accessibilityRole="button"
											accessibilityLabel="Retry loading locations"
											hitSlop={8}
										>
											<Text style={styles.bannerAction}>Retry</Text>
										</Pressable>
									</View>
								)}
								{errors.locationId !== undefined ? (
									<Text style={styles.inlineError}>{errors.locationId}</Text>
								) : (
									<Text style={styles.helperText}>
										{locationForbidden
											? 'Runners are not assigned a location.'
											: selectedRole === null
												? 'Select a role to see valid locations.'
												: locationRequired
													? 'Only locations valid for the selected role are shown.'
													: 'Location is optional for this role. Only matching locations are shown.'}
									</Text>
								)}
							</View>

							<View style={styles.formActions}>
								<Pressable
									onPress={handleClose}
									disabled={createEmployee.isPending}
									accessibilityRole="button"
									accessibilityLabel="Cancel adding employee"
									style={({ pressed }) => [
										styles.secondaryButton,
										pressed && styles.pressed,
										createEmployee.isPending && styles.disabled,
									]}
								>
									<Text style={styles.secondaryButtonText}>Cancel</Text>
								</Pressable>
								<Pressable
									onPress={handleSubmit}
									disabled={isSubmitDisabled}
									accessibilityRole="button"
									accessibilityLabel="Create employee"
									accessibilityState={{
										disabled: isSubmitDisabled,
										busy: createEmployee.isPending,
									}}
									style={({ pressed }) => [
										styles.primaryButton,
										pressed && !isSubmitDisabled && styles.primaryButtonPressed,
										isSubmitDisabled && styles.disabled,
									]}
								>
									{createEmployee.isPending && (
										<ActivityIndicator size="small" color={colors.accentText} />
									)}
									<Text style={styles.primaryButtonText}>
										{createEmployee.isPending
											? 'Creating employee…'
											: 'Create employee'}
									</Text>
								</Pressable>
							</View>
						</ScrollView>
					</SafeAreaView>
				</View>
			</KeyboardAvoidingView>
		</Modal>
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
			backgroundColor: 'rgba(2, 6, 23, 0.6)',
		},
		sheet: {
			maxHeight: '94%',
			backgroundColor: colors.surface,
			borderTopLeftRadius: 28,
			borderTopRightRadius: 28,
			borderColor: colors.border,
			borderWidth: 1,
			overflow: 'hidden',
		},
		sheetSafe: { maxHeight: '100%' },
		sheetHeader: {
			flexDirection: 'row',
			alignItems: 'flex-start',
			justifyContent: 'space-between',
			gap: 12,
			paddingHorizontal: 20,
			paddingTop: 20,
			paddingBottom: 14,
			borderBottomColor: colors.divider,
			borderBottomWidth: 1,
		},
		sheetTitleBlock: { flex: 1, minWidth: 0, gap: 4 },
		eyebrow: {
			color: colors.focus,
			fontSize: 10,
			fontWeight: '700',
			letterSpacing: 2,
			textTransform: 'uppercase',
		},
		sheetTitle: { color: colors.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.4 },
		sheetSubtitle: { color: colors.muted, fontSize: 13, lineHeight: 19 },
		closeButton: {
			width: 40,
			height: 40,
			borderRadius: 20,
			borderWidth: 1,
			borderColor: colors.border,
			alignItems: 'center',
			justifyContent: 'center',
		},
		closeButtonText: { color: colors.textSecondary, fontSize: 22, lineHeight: 24 },
		pressed: { opacity: 0.75 },
		disabled: { opacity: 0.55 },
		formScroll: { flexGrow: 0 },
		formContent: { padding: 20, paddingBottom: 24, gap: 16 },
		errorBanner: {
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			backgroundColor: colors.errorBackground,
			paddingHorizontal: 14,
			paddingVertical: 10,
		},
		errorBannerText: { color: colors.errorText, fontSize: 13, lineHeight: 19, flex: 1 },
		bannerAction: { color: colors.focus, fontSize: 13, fontWeight: '700' },
		field: { gap: 6 },
		label: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
		optional: { color: colors.subtle, fontWeight: '400' },
		input: {
			backgroundColor: colors.inputBackground,
			borderColor: colors.inputBorder,
			borderWidth: 1,
			borderRadius: 14,
			color: colors.text,
			fontSize: 15,
			minHeight: 50,
			paddingHorizontal: 14,
			paddingVertical: 12,
		},
		inputError: { borderColor: colors.errorBorder },
		inlineError: { color: colors.inlineError, fontSize: 13, lineHeight: 18 },
		helperText: { color: colors.subtle, fontSize: 12, lineHeight: 18 },
		codeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
		codeSuffixInput: { flex: 1 },
		prefixBadge: {
			minHeight: 50,
			minWidth: 56,
			paddingHorizontal: 12,
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.inputBorder,
			backgroundColor: colors.surfaceSoft,
			alignItems: 'center',
			justifyContent: 'center',
		},
		prefixBadgeText: {
			color: colors.textSecondary,
			fontSize: 13,
			fontWeight: '700',
			letterSpacing: 0.4,
		},
		inlineLoading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
		inlineErrorBanner: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: 12,
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			backgroundColor: colors.errorBackground,
			paddingHorizontal: 12,
			paddingVertical: 10,
		},
		passwordContainer: { justifyContent: 'center' },
		passwordInput: { paddingRight: 68 },
		passwordToggle: {
			position: 'absolute',
			right: 4,
			top: 0,
			bottom: 0,
			width: 56,
			alignItems: 'center',
			justifyContent: 'center',
			borderRadius: 10,
		},
		passwordToggleText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		optionList: { gap: 8 },
		option: {
			flexDirection: 'row',
			alignItems: 'flex-start',
			gap: 10,
			minHeight: 46,
			paddingHorizontal: 12,
			paddingVertical: 10,
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		optionSelected: { borderColor: colors.focus, backgroundColor: colors.surfaceSoft },
		radio: {
			width: 20,
			height: 20,
			borderRadius: 10,
			borderWidth: 2,
			borderColor: colors.inputBorder,
			alignItems: 'center',
			justifyContent: 'center',
			marginTop: 1,
		},
		radioSelected: { borderColor: colors.accent },
		radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
		optionText: { flex: 1, minWidth: 0, gap: 2 },
		optionLabel: { color: colors.text, fontSize: 14, fontWeight: '500' },
		optionLabelSelected: { fontWeight: '700' },
		optionDescription: { color: colors.subtle, fontSize: 12, lineHeight: 17 },
		selectTrigger: {
			minHeight: 50,
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.inputBorder,
			backgroundColor: colors.inputBackground,
			paddingHorizontal: 14,
			paddingVertical: 12,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 12,
		},
		selectTriggerText: { flex: 1, color: colors.text, fontSize: 15 },
		selectPlaceholder: { color: colors.placeholder },
		selectChevron: { color: colors.subtle, fontSize: 11, fontWeight: '700' },
		formActions: {
			flexDirection: 'row',
			gap: 10,
			borderTopColor: colors.divider,
			borderTopWidth: 1,
			paddingTop: 16,
			marginTop: 4,
		},
		secondaryButton: {
			flex: 1,
			minHeight: 50,
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			alignItems: 'center',
			justifyContent: 'center',
			paddingHorizontal: 12,
		},
		secondaryButtonText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
		primaryButton: {
			flex: 1.4,
			minHeight: 50,
			borderRadius: 14,
			backgroundColor: colors.accent,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'center',
			gap: 8,
			paddingHorizontal: 12,
		},
		primaryButtonPressed: { backgroundColor: colors.accentPressed },
		primaryButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '600' },
	});
}
