import { useRef, useState } from 'react';
import {
	ActivityIndicator,
	KeyboardAvoidingView,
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
import { useLogin } from '../hooks/use-login';
import { getLoginErrorMessage } from '../services/login-errors';
import type { AuthEmployee, LoginFieldErrors } from '../types';
import { hasFieldErrors, validateLoginInput } from '../validation';

interface LoginScreenProps {
	onSuccess: (employee: AuthEmployee) => void;
	notice?: 'session-expired';
}

type FocusedField = 'identifier' | 'password' | undefined;

export function LoginScreen({ onSuccess, notice }: LoginScreenProps) {
	const { colors, theme, toggleTheme } = useTheme();
	const [identifier, setIdentifier] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [focusedField, setFocusedField] = useState<FocusedField>(undefined);
	const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const identifierInputRef = useRef<TextInputInstance>(null);
	const passwordInputRef = useRef<TextInputInstance>(null);
	const login = useLogin();
	const styles = makeStyles(colors);

	function clearFieldError(field: keyof LoginFieldErrors) {
		setSubmitError(undefined);
		setFieldErrors((current) => {
			if (current[field] === undefined) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function handleSubmit() {
		if (login.isPending) return;
		setSubmitError(undefined);
		const errors = validateLoginInput({ identifier, password });
		setFieldErrors(errors);
		if (hasFieldErrors(errors)) {
			if (errors.identifier !== undefined) identifierInputRef.current?.focus();
			else passwordInputRef.current?.focus();
			return;
		}

		login.mutate(
			{ identifier, password },
			{
				onSuccess,
				onError: (error) => setSubmitError(getLoginErrorMessage(error)),
			},
		);
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
			<KeyboardAvoidingView
				style={styles.flex}
				behavior={Platform.OS === 'ios' ? 'padding' : undefined}
			>
				<ScrollView
					contentContainerStyle={styles.scrollContent}
					keyboardShouldPersistTaps="handled"
					showsVerticalScrollIndicator={false}
				>
					<View style={styles.topRow}>
						<Pressable
							onPress={toggleTheme}
							accessibilityRole="button"
							accessibilityLabel={
								theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
							}
							style={({ pressed }) => [
								styles.themeButton,
								pressed && styles.themeButtonPressed,
							]}
						>
							<Text style={styles.themeButtonText}>
								{theme === 'dark' ? 'Light mode' : 'Dark mode'}
							</Text>
						</Pressable>
					</View>

					<View style={styles.container}>
						<View style={styles.brand}>
							<View style={styles.badge}>
								<Text style={styles.badgeText}>VCM PLATFORM</Text>
							</View>
							<Text style={styles.brandTitle}>Welcome back</Text>
							<Text style={styles.brandSubtitle}>
								Manage vehicle custody, transfers, and operations securely.
							</Text>
						</View>

						<View style={styles.card}>
							<View style={styles.header}>
								<Text style={styles.title} accessibilityRole="header">
									Sign in to your account
								</Text>
								<Text style={styles.description}>
									Enter your credentials to access the VCM workspace.
								</Text>
							</View>

							{notice === 'session-expired' && submitError === undefined && (
								<View
									style={styles.errorBanner}
									accessibilityRole="alert"
									accessibilityLiveRegion="polite"
								>
									<Text style={styles.errorBannerText}>
										Your session expired. Sign in again to continue.
									</Text>
								</View>
							)}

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
								<Text style={styles.label}>Email, employee code, or phone</Text>
								<TextInput
									ref={identifierInputRef}
									style={[
										styles.input,
										focusedField === 'identifier' &&
											fieldErrors.identifier === undefined &&
											styles.inputFocused,
										fieldErrors.identifier !== undefined && styles.inputError,
									]}
									value={identifier}
									onChangeText={(value) => {
										setIdentifier(value);
										clearFieldError('identifier');
									}}
									onFocus={() => setFocusedField('identifier')}
									onBlur={() => setFocusedField(undefined)}
									placeholder="e.g. WH-001 or you@vcm.test"
									placeholderTextColor={colors.placeholder}
									autoCapitalize="none"
									autoCorrect={false}
									autoComplete="username"
									textContentType="username"
									keyboardType="email-address"
									returnKeyType="next"
									onSubmitEditing={() => passwordInputRef.current?.focus()}
									editable={!login.isPending}
									accessibilityLabel="Email, employee code, or phone"
								/>
								{fieldErrors.identifier !== undefined && (
									<Text style={styles.inlineError}>{fieldErrors.identifier}</Text>
								)}
							</View>

							<View style={styles.field}>
								<Text style={styles.label}>Password</Text>
								<View style={styles.passwordContainer}>
									<TextInput
										ref={passwordInputRef}
										style={[
											styles.input,
											styles.passwordInput,
											focusedField === 'password' &&
												fieldErrors.password === undefined &&
												styles.inputFocused,
											fieldErrors.password !== undefined && styles.inputError,
										]}
										value={password}
										onChangeText={(value) => {
											setPassword(value);
											clearFieldError('password');
										}}
										onFocus={() => setFocusedField('password')}
										onBlur={() => setFocusedField(undefined)}
										placeholder="Enter your password"
										placeholderTextColor={colors.placeholder}
										secureTextEntry={!showPassword}
										autoCapitalize="none"
										autoCorrect={false}
										autoComplete="current-password"
										textContentType="password"
										returnKeyType="go"
										onSubmitEditing={handleSubmit}
										editable={!login.isPending}
										accessibilityLabel="Password"
									/>
									<Pressable
										onPress={() => setShowPassword((visible) => !visible)}
										disabled={login.isPending}
										hitSlop={8}
										accessibilityRole="button"
										accessibilityLabel={
											showPassword ? 'Hide password' : 'Show password'
										}
										style={styles.toggleButton}
									>
										<Text style={styles.toggleText}>
											{showPassword ? 'Hide' : 'Show'}
										</Text>
									</Pressable>
								</View>
								{fieldErrors.password !== undefined && (
									<Text style={styles.inlineError}>{fieldErrors.password}</Text>
								)}
							</View>

							<Pressable
								onPress={handleSubmit}
								disabled={login.isPending}
								accessibilityRole="button"
								accessibilityState={{
									disabled: login.isPending,
									busy: login.isPending,
								}}
								style={({ pressed }) => [
									styles.submitButton,
									login.isPending && styles.buttonDisabled,
									pressed && !login.isPending && styles.submitButtonPressed,
								]}
							>
								{login.isPending && (
									<ActivityIndicator size="small" color={colors.accentText} />
								)}
								<Text style={styles.submitButtonText}>
									{login.isPending ? 'Signing in…' : 'Sign in'}
								</Text>
							</Pressable>

							<Text style={styles.footer}>
								Access is limited to authorized VCM employees.
							</Text>
						</View>
					</View>
				</ScrollView>
			</KeyboardAvoidingView>
		</SafeAreaView>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		safeArea: { flex: 1, backgroundColor: colors.background },
		flex: { flex: 1 },
		scrollContent: { flexGrow: 1, paddingHorizontal: 20, paddingVertical: 20 },
		topRow: { alignItems: 'flex-end', marginBottom: 8 },
		themeButton: {
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			paddingHorizontal: 14,
			paddingVertical: 10,
			borderRadius: 999,
		},
		themeButtonPressed: { opacity: 0.85 },
		themeButtonText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		container: { width: '100%', maxWidth: 420, alignSelf: 'center', marginTop: 12 },
		brand: { alignItems: 'center', marginBottom: 32 },
		badge: {
			borderWidth: 1,
			borderColor: 'rgba(56,189,248,0.2)',
			backgroundColor: 'rgba(56,189,248,0.1)',
			paddingHorizontal: 12,
			paddingVertical: 6,
			borderRadius: 999,
			marginBottom: 18,
		},
		badgeText: { color: colors.focus, fontSize: 11, fontWeight: '700', letterSpacing: 2.2 },
		brandTitle: {
			color: colors.text,
			fontSize: 34,
			fontWeight: '700',
			letterSpacing: -0.5,
			textAlign: 'center',
		},
		brandSubtitle: {
			color: colors.muted,
			fontSize: 14,
			fontWeight: '400',
			lineHeight: 22,
			marginTop: 10,
			textAlign: 'center',
			maxWidth: 300,
		},
		card: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 28,
			padding: 24,
			shadowColor: '#000000',
			shadowOffset: { width: 0, height: 20 },
			shadowOpacity: 0.12,
			shadowRadius: 30,
			elevation: 6,
		},
		header: { marginBottom: 24, gap: 8 },
		title: { color: colors.text, fontSize: 24, fontWeight: '700', letterSpacing: -0.3 },
		description: { color: colors.muted, fontSize: 14, lineHeight: 21 },
		errorBanner: {
			backgroundColor: colors.errorBackground,
			borderColor: colors.errorBorder,
			borderWidth: 1,
			borderRadius: 14,
			paddingHorizontal: 14,
			paddingVertical: 12,
			marginBottom: 20,
		},
		errorBannerText: { color: colors.errorText, fontSize: 14, lineHeight: 20 },
		field: { marginBottom: 18, gap: 6 },
		label: { color: colors.textSecondary, fontSize: 14, fontWeight: '500' },
		input: {
			backgroundColor: colors.inputBackground,
			borderColor: colors.inputBorder,
			borderWidth: 1,
			borderRadius: 14,
			color: colors.text,
			fontSize: 15,
			minHeight: 50,
			paddingHorizontal: 16,
			paddingVertical: 13,
		},
		inputFocused: { borderColor: colors.focus },
		inputError: { borderColor: colors.errorBorder },
		passwordContainer: { position: 'relative', justifyContent: 'center' },
		passwordInput: { paddingRight: 68 },
		toggleButton: {
			position: 'absolute',
			right: 4,
			top: 0,
			bottom: 0,
			width: 56,
			alignItems: 'center',
			justifyContent: 'center',
			borderRadius: 8,
		},
		toggleText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		inlineError: { color: colors.inlineError, fontSize: 13, lineHeight: 18 },
		submitButton: {
			backgroundColor: colors.accent,
			borderRadius: 14,
			minHeight: 50,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'center',
			gap: 8,
			paddingHorizontal: 16,
			paddingVertical: 14,
			marginTop: 4,
		},
		submitButtonPressed: { backgroundColor: colors.accentPressed },
		buttonDisabled: { opacity: 0.6 },
		submitButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '600' },
		footer: {
			borderTopColor: colors.divider,
			borderTopWidth: 1,
			color: colors.subtle,
			fontSize: 12,
			lineHeight: 18,
			marginTop: 20,
			paddingTop: 16,
			textAlign: 'center',
		},
	});
}
