import {
	canAccessCustody,
	canViewVehicles,
	EMPLOYEE_ROLE_LABELS,
	getLandingRoute,
} from '@vcm/shared/contracts';
import { usePathname, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import {
	ActivityIndicator,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	useWindowDimensions,
	View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { logoutMobileSession } from '@/features/auth/auth-session';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { ApiError } from '@/lib/api-client';
import type { ThemeName } from '@/theme/theme';
import { useTheme } from '@/theme/theme-provider';

const WHITESPACE_PATTERN = /\s+/;
const THEME_OPTIONS: ThemeName[] = ['light', 'dark'];

function getInitials(name: string): string {
	const parts = name.trim().split(WHITESPACE_PATTERN).filter(Boolean);
	if (parts.length === 0) {
		return '?';
	}
	const first = parts[0]?.charAt(0) ?? '';
	const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? '') : '';
	return `${first}${last}`.toUpperCase();
}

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

type NavRoute = '/employees' | '/vehicles' | '/locations' | '/custody' | '/profile';

export function AppShell({ children }: { children: ReactNode }) {
	const { colors, theme, setTheme } = useTheme();
	const router = useRouter();
	const pathname = usePathname();
	const session = useAuthSession();
	const { width: windowWidth } = useWindowDimensions();
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const [isSigningOut, setIsSigningOut] = useState(false);
	const [signOutError, setSignOutError] = useState<string | undefined>(undefined);
	const styles = makeStyles(colors);
	const employee = session.employee;

	if (employee === null) {
		return null;
	}

	const landingRoute = getLandingRoute(employee.role);
	const canVehicles = canViewVehicles(employee.role);
	const canCustody = canAccessCustody(employee.role);
	const navItems: Array<{ href: NavRoute; label: string }> = [
		...(landingRoute === '/employees'
			? [{ href: '/employees' as const, label: 'Employees' }]
			: []),
		...(canVehicles ? [{ href: '/vehicles' as const, label: 'Vehicles' }] : []),
		{ href: '/locations', label: 'Locations' },
		...(canCustody ? [{ href: '/custody' as const, label: 'Custody' }] : []),
		{ href: '/profile', label: 'Profile' },
	];
	const initials = getInitials(employee.name);
	const isProfileActive = pathname === '/profile' || pathname.startsWith('/profile/');
	const drawerWidth = Math.min(windowWidth * 0.86, 336);

	function openMenu() {
		setSignOutError(undefined);
		setIsMenuOpen(true);
	}

	function closeMenu() {
		if (!isSigningOut) {
			setIsMenuOpen(false);
		}
	}

	function handleNavigate(href: NavRoute) {
		if (isSigningOut) {
			return;
		}
		setIsMenuOpen(false);
		const isActive = pathname === href || pathname.startsWith(`${href}/`);
		if (!isActive) {
			router.replace(href);
		}
	}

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
					<Pressable
						onPress={openMenu}
						accessibilityRole="button"
						accessibilityLabel="Open navigation menu"
						accessibilityState={{ expanded: isMenuOpen }}
						style={({ pressed }) => [
							styles.iconButton,
							pressed && styles.buttonPressed,
						]}
					>
						<View style={styles.menuBars}>
							<View style={styles.menuBar} />
							<View style={styles.menuBar} />
							<View style={styles.menuBar} />
						</View>
					</Pressable>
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
						onPress={() => {
							handleNavigate('/profile');
						}}
						accessibilityRole="button"
						accessibilityLabel="Open profile"
						accessibilityState={{ selected: isProfileActive }}
						style={({ pressed }) => [
							styles.profileButton,
							isProfileActive && styles.profileButtonActive,
							pressed && styles.buttonPressed,
						]}
					>
						<Text
							style={[
								styles.profileButtonText,
								isProfileActive && styles.profileButtonTextActive,
							]}
						>
							{initials}
						</Text>
					</Pressable>
				</View>
			</View>

			<View style={styles.content}>{children}</View>

			<Modal
				visible={isMenuOpen}
				transparent
				animationType="fade"
				statusBarTranslucent
				onRequestClose={closeMenu}
			>
				<View style={styles.modalRoot}>
					<Pressable
						onPress={closeMenu}
						disabled={isSigningOut}
						accessibilityRole="button"
						accessibilityLabel="Close navigation menu"
						style={styles.backdrop}
					/>
					<SafeAreaView
						style={[styles.drawer, { width: drawerWidth }]}
						edges={['top', 'bottom', 'left']}
					>
						<View style={styles.drawerTop}>
							<View style={styles.brandBadge}>
								<Text style={styles.brandBadgeText}>VCM</Text>
							</View>
							<View style={styles.drawerBrandText}>
								<Text style={styles.drawerTitle} numberOfLines={1}>
									Vehicle Custody
								</Text>
								<Text style={styles.drawerSubtitle} numberOfLines={1}>
									Operations workspace
								</Text>
							</View>
							<Pressable
								onPress={closeMenu}
								disabled={isSigningOut}
								accessibilityRole="button"
								accessibilityLabel="Close navigation menu"
								style={({ pressed }) => [
									styles.drawerCloseButton,
									isSigningOut && styles.buttonDisabled,
									pressed && !isSigningOut && styles.buttonPressed,
								]}
							>
								<Text style={styles.drawerCloseText}>×</Text>
							</Pressable>
						</View>

						<View style={styles.drawerUser}>
							<View style={styles.drawerAvatar}>
								<Text style={styles.drawerAvatarText}>{initials}</Text>
							</View>
							<View style={styles.drawerUserText}>
								<Text style={styles.drawerUserName} numberOfLines={1}>
									{employee.name}
								</Text>
								<Text style={styles.drawerUserRole} numberOfLines={1}>
									{EMPLOYEE_ROLE_LABELS[employee.role]}
								</Text>
							</View>
						</View>

						<ScrollView
							style={styles.drawerScroll}
							contentContainerStyle={styles.drawerScrollContent}
						>
							<Text style={styles.sectionLabel}>Workspace</Text>
							<View style={styles.navList}>
								{navItems.map((item) => {
									const active =
										pathname === item.href ||
										pathname.startsWith(`${item.href}/`);
									return (
										<Pressable
											key={item.href}
											onPress={() => {
												handleNavigate(item.href);
											}}
											disabled={isSigningOut}
											accessibilityRole="button"
											accessibilityLabel={`Go to ${item.label}`}
											accessibilityState={{ selected: active }}
											style={({ pressed }) => [
												styles.navItem,
												active && styles.navItemActive,
												isSigningOut && styles.buttonDisabled,
												pressed && !active && styles.buttonPressed,
											]}
										>
											<Text
												style={[
													styles.navLabel,
													active && styles.navLabelActive,
												]}
											>
												{item.label}
											</Text>
											{active && <View style={styles.navActiveDot} />}
										</Pressable>
									);
								})}
							</View>
						</ScrollView>

						<View style={styles.drawerFooter}>
							<View style={styles.appearanceRow}>
								<Text style={styles.sectionLabel}>Appearance</Text>
								<View style={styles.themeControl}>
									{THEME_OPTIONS.map((option) => {
										const selected = theme === option;
										return (
											<Pressable
												key={option}
												onPress={() => {
													setTheme(option);
												}}
												accessibilityRole="button"
												accessibilityLabel={`${option === 'light' ? 'Light' : 'Dark'} mode`}
												accessibilityState={{ selected }}
												style={({ pressed }) => [
													styles.themeOption,
													selected && styles.themeOptionActive,
													pressed && !selected && styles.buttonPressed,
												]}
											>
												<Text
													style={[
														styles.themeOptionText,
														selected && styles.themeOptionTextActive,
													]}
												>
													{option === 'light' ? 'Light' : 'Dark'}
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
									<ActivityIndicator size="small" color={colors.errorText} />
								)}
								<Text style={styles.signOutButtonText}>
									{isSigningOut ? 'Signing out…' : 'Sign out'}
								</Text>
							</Pressable>
						</View>
					</SafeAreaView>
				</View>
			</Modal>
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
			paddingHorizontal: 16,
			paddingVertical: 10,
		},
		topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
		iconButton: {
			width: 42,
			height: 42,
			borderRadius: 12,
			alignItems: 'center',
			justifyContent: 'center',
		},
		menuBars: { gap: 4 },
		menuBar: {
			width: 19,
			height: 2,
			borderRadius: 2,
			backgroundColor: colors.text,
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
		profileButton: {
			width: 42,
			height: 42,
			borderRadius: 21,
			backgroundColor: colors.surfaceSoft,
			borderWidth: 1,
			borderColor: colors.border,
			alignItems: 'center',
			justifyContent: 'center',
		},
		profileButtonActive: {
			backgroundColor: colors.accent,
			borderColor: colors.accent,
		},
		profileButtonText: { color: colors.text, fontSize: 13, fontWeight: '800' },
		profileButtonTextActive: { color: colors.accentText },
		buttonPressed: { opacity: 0.75 },
		buttonDisabled: { opacity: 0.6 },
		content: { flex: 1, backgroundColor: colors.background },
		modalRoot: { flex: 1, flexDirection: 'row' },
		backdrop: {
			position: 'absolute',
			top: 0,
			right: 0,
			bottom: 0,
			left: 0,
			backgroundColor: 'rgba(2, 6, 23, 0.55)',
		},
		drawer: {
			height: '100%',
			backgroundColor: colors.surface,
			borderRightWidth: 1,
			borderRightColor: colors.border,
			elevation: 16,
			shadowColor: '#020617',
			shadowOpacity: 0.25,
			shadowRadius: 24,
			shadowOffset: { width: 4, height: 0 },
		},
		drawerTop: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: 10,
			paddingHorizontal: 20,
			paddingVertical: 14,
			borderBottomWidth: 1,
			borderBottomColor: colors.border,
		},
		drawerBrandText: { flex: 1, minWidth: 0 },
		drawerTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
		drawerSubtitle: { color: colors.subtle, fontSize: 11, marginTop: 1 },
		drawerCloseButton: {
			width: 38,
			height: 38,
			borderRadius: 12,
			alignItems: 'center',
			justifyContent: 'center',
		},
		drawerCloseText: {
			color: colors.subtle,
			fontSize: 28,
			lineHeight: 30,
			fontWeight: '300',
		},
		drawerUser: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: 12,
			paddingHorizontal: 20,
			paddingVertical: 16,
			borderBottomWidth: 1,
			borderBottomColor: colors.border,
		},
		drawerAvatar: {
			width: 44,
			height: 44,
			borderRadius: 16,
			backgroundColor: colors.surfaceSoft,
			borderWidth: 1,
			borderColor: colors.border,
			alignItems: 'center',
			justifyContent: 'center',
		},
		drawerAvatarText: { color: colors.text, fontSize: 14, fontWeight: '800' },
		drawerUserText: { flex: 1, minWidth: 0 },
		drawerUserName: { color: colors.text, fontSize: 14, fontWeight: '700' },
		drawerUserRole: { color: colors.subtle, fontSize: 12, marginTop: 2 },
		drawerScroll: { flex: 1 },
		drawerScrollContent: { paddingHorizontal: 12, paddingVertical: 16 },
		sectionLabel: {
			color: colors.subtle,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 1.4,
			textTransform: 'uppercase',
		},
		navList: { marginTop: 8, gap: 4 },
		navItem: {
			minHeight: 46,
			paddingHorizontal: 14,
			borderRadius: 12,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 12,
		},
		navItemActive: { backgroundColor: colors.surfaceSoft },
		navLabel: { color: colors.muted, fontSize: 14, fontWeight: '600' },
		navLabelActive: { color: colors.text },
		navActiveDot: {
			width: 6,
			height: 6,
			borderRadius: 3,
			backgroundColor: colors.accent,
		},
		drawerFooter: {
			borderTopWidth: 1,
			borderTopColor: colors.border,
			padding: 16,
			gap: 12,
		},
		appearanceRow: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 12,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surfaceSoft,
			borderRadius: 14,
			paddingHorizontal: 14,
			paddingVertical: 8,
		},
		themeControl: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: 4,
			padding: 3,
			borderRadius: 999,
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
		},
		themeOption: {
			minHeight: 30,
			paddingHorizontal: 10,
			borderRadius: 999,
			alignItems: 'center',
			justifyContent: 'center',
		},
		themeOptionActive: { backgroundColor: colors.accent },
		themeOptionText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
		themeOptionTextActive: { color: colors.accentText },
		signOutError: {
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			backgroundColor: colors.errorBackground,
			paddingHorizontal: 14,
			paddingVertical: 10,
		},
		signOutErrorText: { color: colors.errorText, fontSize: 13, lineHeight: 18 },
		signOutButton: {
			minHeight: 46,
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'center',
			gap: 6,
			paddingHorizontal: 16,
		},
		signOutButtonText: { color: colors.errorText, fontSize: 14, fontWeight: '700' },
	});
}
