import { EMPLOYEE_ROLE_LABELS, getLandingRoute } from '@vcm/shared/contracts';
import { usePathname, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logoutMobileSession } from '@/features/auth/auth-session';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { ApiError } from '@/lib/api-client';
import { useTheme } from '@/theme/theme-provider';

function getLogoutErrorMessage(error: unknown): string {
	if (error instanceof ApiError) {
		if (error.kind === 'timeout') {
			return 'Signing out timed out. Check your connection and try again.';
		}
		if (error.kind === 'network') {
			return 'Unable to reach the server to sign out. Check your connection and try again.';
		}
		if (error.status !== undefined && error.status >= 500) {
			return 'The server is unavailable right now. Please try signing out again shortly.';
		}
	}
	return 'Unable to sign out right now. Please try again.';
}

type NavRoute = '/employees' | '/profile';

export function AppShell({ children }: { children: ReactNode }) {
	const { colors, theme, toggleTheme } = useTheme();
	const router = useRouter();
	const pathname = usePathname();
	const session = useAuthSession();
	const [isSigningOut, setIsSigningOut] = useState(false);
	const [signOutError, setSignOutError] = useState<string | undefined>(undefined);
	const styles = makeStyles(colors);
	const employee = session.employee;

	if (employee === null) {
		return null;
	}

	const landingRoute = getLandingRoute(employee.role);
	const navItems: Array<{ href: NavRoute; label: string }> = [
		...(landingRoute === '/employees'
			? [{ href: '/employees' as const, label: 'Employees' }]
			: []),
		{ href: '/profile', label: 'Profile' },
	];

	async function handleSignOut() {
		if (isSigningOut) {
			return;
		}
		setIsSigningOut(true);
		setSignOutError(undefined);
		try {
			await logoutMobileSession();
		} catch (error) {
			setSignOutError(getLogoutErrorMessage(error));
		} finally {
			setIsSigningOut(false);
		}
	}

	return (
		<SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
			<View style={styles.header}>
				<View style={styles.topRow}>
					<View style={styles.brandRow}>
						<View style={styles.brandBadge}>
							<Text style={styles.brandBadgeText}>VCM</Text>
						</View>
						<View style={styles.brandText}>
							<Text style={styles.brandTitle} numberOfLines={1}>
								Vehicle Custody
							</Text>
							<Text style={styles.brandSubtitle} numberOfLines={1}>
								Operations workspace
							</Text>
						</View>
					</View>
					<Pressable
						onPress={toggleTheme}
						accessibilityRole="button"
						accessibilityLabel={
							theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
						}
						style={({ pressed }) => [
							styles.themeButton,
							pressed && styles.buttonPressed,
						]}
					>
						<Text style={styles.themeButtonText}>
							{theme === 'dark' ? 'Light' : 'Dark'}
						</Text>
					</Pressable>
				</View>

				<View style={styles.accountRow}>
					<View style={styles.accountText}>
						<Text style={styles.accountName} numberOfLines={1}>
							{employee.name}
						</Text>
						<Text style={styles.accountRole} numberOfLines={1}>
							{EMPLOYEE_ROLE_LABELS[employee.role]}
						</Text>
					</View>
					<Pressable
						onPress={() => {
							handleSignOut().catch(() => undefined);
						}}
						disabled={isSigningOut}
						accessibilityRole="button"
						accessibilityLabel="Sign out"
						accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
						style={({ pressed }) => [
							styles.signOutButton,
							isSigningOut && styles.buttonDisabled,
							pressed && !isSigningOut && styles.buttonPressed,
						]}
					>
						{isSigningOut && (
							<ActivityIndicator size="small" color={colors.textSecondary} />
						)}
						<Text style={styles.signOutButtonText}>
							{isSigningOut ? 'Signing out…' : 'Sign out'}
						</Text>
					</Pressable>
				</View>

				<View style={styles.nav} accessibilityRole="tablist">
					{navItems.map((item) => {
						const active =
							pathname === item.href || pathname.startsWith(`${item.href}/`);
						return (
							<Pressable
								key={item.href}
								onPress={() => {
									if (!active) {
										router.replace(item.href);
									}
								}}
								accessibilityRole="tab"
								accessibilityLabel={item.label}
								accessibilityState={{ selected: active }}
								style={({ pressed }) => [
									styles.navItem,
									active && styles.navItemActive,
									pressed && !active && styles.buttonPressed,
								]}
							>
								<Text style={[styles.navLabel, active && styles.navLabelActive]}>
									{item.label}
								</Text>
							</Pressable>
						);
					})}
				</View>
			</View>

			{signOutError !== undefined && (
				<View style={styles.signOutError} accessibilityRole="alert">
					<Text style={styles.signOutErrorText}>{signOutError}</Text>
				</View>
			)}

			<View style={styles.content}>{children}</View>
		</SafeAreaView>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		safeArea: { flex: 1, backgroundColor: colors.background },
		header: {
			backgroundColor: colors.surface,
			borderBottomColor: colors.border,
			borderBottomWidth: 1,
			paddingHorizontal: 20,
			paddingBottom: 12,
			paddingTop: 10,
			gap: 10,
		},
		topRow: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 12,
		},
		brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
		brandBadge: {
			width: 38,
			height: 38,
			borderRadius: 12,
			backgroundColor: colors.accent,
			alignItems: 'center',
			justifyContent: 'center',
		},
		brandBadgeText: {
			color: colors.accentText,
			fontSize: 11,
			fontWeight: '800',
			letterSpacing: 0.5,
		},
		brandText: { flex: 1, minWidth: 0 },
		brandTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
		brandSubtitle: { color: colors.subtle, fontSize: 11, marginTop: 1 },
		themeButton: {
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surfaceSoft,
			paddingHorizontal: 12,
			minHeight: 38,
			borderRadius: 999,
			alignItems: 'center',
			justifyContent: 'center',
		},
		themeButtonText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		buttonPressed: { opacity: 0.75 },
		buttonDisabled: { opacity: 0.6 },
		accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
		accountText: { flex: 1, minWidth: 0 },
		accountName: { color: colors.text, fontSize: 14, fontWeight: '600' },
		accountRole: { color: colors.subtle, fontSize: 12, marginTop: 1 },
		signOutButton: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'center',
			gap: 6,
			minHeight: 38,
			paddingHorizontal: 14,
			borderRadius: 999,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		signOutButtonText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		nav: {
			flexDirection: 'row',
			alignSelf: 'flex-start',
			backgroundColor: colors.surfaceSoft,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 999,
			padding: 4,
			gap: 4,
		},
		navItem: {
			minHeight: 36,
			paddingHorizontal: 16,
			borderRadius: 999,
			alignItems: 'center',
			justifyContent: 'center',
		},
		navItemActive: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
		},
		navLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
		navLabelActive: { color: colors.text },
		signOutError: {
			marginHorizontal: 20,
			marginTop: 10,
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			backgroundColor: colors.errorBackground,
			paddingHorizontal: 14,
			paddingVertical: 10,
		},
		signOutErrorText: { color: colors.errorText, fontSize: 13, lineHeight: 18 },
		content: { flex: 1, backgroundColor: colors.background },
	});
}
