import { EMPLOYEE_ROLE_LABELS, type Employee, type LocationListItem } from '@vcm/shared/contracts';
import {
	ActivityIndicator,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { RoleBadge } from '@/features/employees/components/role-badge';
import { getProfileErrorMessage } from '@/features/employees/services/employee.service';
import { useLocations } from '@/features/locations/hooks/use-locations';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service';
import { useTheme } from '@/theme/theme-provider';
import { useCurrentEmployee } from '../hooks/use-current-employee';

const WHITESPACE_PATTERN = /\s+/;

function getInitials(name: string): string {
	const parts = name.trim().split(WHITESPACE_PATTERN).filter(Boolean);
	if (parts.length === 0) {
		return '?';
	}
	const first = parts[0]?.charAt(0) ?? '';
	const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? '') : '';
	return `${first}${last}`.toUpperCase();
}

function formatDate(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return date.toLocaleDateString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
	});
}

function getLocationLabel(
	employee: Employee,
	locationMap: ReadonlyMap<string, LocationListItem>,
	locationsState: { isLoading: boolean; isError: boolean },
): string {
	if (employee.locationId === null) {
		return 'Not assigned';
	}
	const location = locationMap.get(employee.locationId);
	if (location !== undefined) {
		return `${location.name} (${location.code})`;
	}
	if (locationsState.isLoading) {
		return 'Loading location…';
	}
	if (locationsState.isError) {
		return 'Location unavailable';
	}
	return 'Unknown location';
}

export function ProfileScreen() {
	const { colors } = useTheme();
	const profileQuery = useCurrentEmployee();
	const locationsQuery = useLocations();
	const styles = makeStyles(colors);
	const locationMap = new Map(
		(locationsQuery.data?.locations ?? []).map((location) => [location.id, location]),
	);
	const employee = profileQuery.data;

	function handleRefresh() {
		profileQuery.refetch().catch(() => undefined);
		locationsQuery.refetch().catch(() => undefined);
	}

	const isInitialLoading = profileQuery.isLoading && employee === undefined;
	const hasInitialError = profileQuery.isError && employee === undefined;

	return (
		<ScrollView
			style={styles.screen}
			contentContainerStyle={styles.content}
			refreshControl={
				<RefreshControl
					refreshing={profileQuery.isRefetching}
					onRefresh={handleRefresh}
					tintColor={colors.accent}
					colors={[colors.accent]}
				/>
			}
		>
			<View style={styles.pageHeader}>
				<Text style={styles.eyebrow}>Account</Text>
				<Text style={styles.pageTitle} accessibilityRole="header">
					Profile
				</Text>
				<Text style={styles.pageSubtitle}>
					Your employee details and operational assignment.
				</Text>
			</View>

			{isInitialLoading ? (
				<ProfileSkeleton colors={colors} />
			) : hasInitialError ? (
				<View style={styles.stateCard}>
					<Text style={styles.stateTitle}>Your profile could not be loaded</Text>
					<Text style={styles.stateText} accessibilityRole="alert">
						{getProfileErrorMessage(profileQuery.error)}
					</Text>
					<Pressable
						onPress={() => {
							profileQuery.refetch().catch(() => undefined);
						}}
						accessibilityRole="button"
						accessibilityLabel="Try loading your profile again"
						style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
					>
						<Text style={styles.primaryButtonText}>Try again</Text>
					</Pressable>
				</View>
			) : employee !== undefined ? (
				<>
					{profileQuery.isError && (
						<View style={styles.errorBanner} accessibilityRole="alert">
							<Text style={styles.errorBannerText}>
								{getProfileErrorMessage(profileQuery.error)}
							</Text>
							<Pressable
								onPress={() => {
									profileQuery.refetch().catch(() => undefined);
								}}
								accessibilityRole="button"
								accessibilityLabel="Retry loading profile"
								hitSlop={8}
							>
								<Text style={styles.bannerAction}>Retry</Text>
							</Pressable>
						</View>
					)}

					<ProfileQrCard employee={employee} />

					<View style={styles.card}>
						<View style={styles.cardHeader}>
							<View style={styles.avatar}>
								<Text style={styles.avatarText} accessible={false}>
									{getInitials(employee.name)}
								</Text>
							</View>
							<View style={styles.identity}>
								<Text style={styles.roleEyebrow}>
									{EMPLOYEE_ROLE_LABELS[employee.role]}
								</Text>
								<Text style={styles.name}>{employee.name}</Text>
								<View style={styles.badges}>
									<Text style={styles.employeeCode}>{employee.employeeCode}</Text>
									<RoleBadge role={employee.role} />
									<View
										style={[
											styles.statusBadge,
											employee.isActive
												? styles.statusActive
												: styles.statusInactive,
										]}
									>
										<Text
											style={[
												styles.statusText,
												employee.isActive
													? styles.statusTextActive
													: styles.statusTextInactive,
											]}
										>
											{employee.isActive ? 'Active' : 'Inactive'}
										</Text>
									</View>
								</View>
							</View>
						</View>

						<View style={styles.details}>
							<ProfileField label="Email" value={employee.email} />
							<ProfileField label="Phone" value={employee.phone ?? 'Not provided'} />
							<ProfileField
								label="Primary location"
								value={getLocationLabel(employee, locationMap, {
									isLoading: locationsQuery.isLoading,
									isError: locationsQuery.isError,
								})}
							/>
							<ProfileField
								label="Member since"
								value={formatDate(employee.createdAt)}
								last
							/>
						</View>

						{locationsQuery.isError && locationsQuery.data === undefined && (
							<View style={styles.locationError}>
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
						)}

						<View style={styles.cardFooter}>
							<Text style={styles.footerText}>
								Profile details are managed by an administrator. Contact your admin
								if anything needs to change.
							</Text>
						</View>
					</View>
				</>
			) : null}
		</ScrollView>
	);
}

function ProfileField({
	label,
	value,
	last = false,
}: {
	label: string;
	value: string;
	last?: boolean;
}) {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	return (
		<View style={[styles.field, !last && styles.fieldDivider]}>
			<Text style={styles.fieldLabel}>{label}</Text>
			<Text style={styles.fieldValue}>{value}</Text>
		</View>
	);
}

function ProfileQrCard({ employee }: { employee: Employee }) {
	const { colors } = useTheme();
	const styles = makeStyles(colors);

	return (
		<View style={styles.qrSection}>
			<Text style={styles.qrTitle}>Your QR code</Text>
			<Text style={styles.qrHint}>Show or scan this during custody handoffs.</Text>
			<View
				style={styles.qrFrame}
				accessible
				accessibilityLabel={`QR code for ${employee.name}`}
			>
				<QRCode
					value={employee.id}
					size={200}
					color="#0f172a"
					backgroundColor="#ffffff"
					ecl="M"
				/>
			</View>
			<Text style={styles.qrValue} selectable>
				{employee.id}
			</Text>
		</View>
	);
}

function ProfileSkeleton({ colors }: { colors: ReturnType<typeof useTheme>['colors'] }) {
	const styles = makeStyles(colors);
	return (
		<View style={styles.card} accessibilityLabel="Loading profile">
			<ActivityIndicator size="small" color={colors.accent} />
			<View style={styles.skeletonBlock}>
				<View style={[styles.skeletonLine, styles.skeletonWide]} />
				<View style={[styles.skeletonLine, styles.skeletonMedium]} />
			</View>
			<View style={styles.skeletonBlock}>
				<View style={[styles.skeletonLine, styles.skeletonMedium]} />
				<View style={[styles.skeletonLine, styles.skeletonWide]} />
			</View>
		</View>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		screen: { flex: 1, backgroundColor: colors.background },
		content: { padding: 20, paddingBottom: 40, gap: 18 },
		pageHeader: { gap: 4 },
		eyebrow: {
			color: colors.focus,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 2,
			textTransform: 'uppercase',
		},
		pageTitle: { color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
		pageSubtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 2 },
		stateCard: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 24,
			padding: 24,
			alignItems: 'center',
			gap: 8,
		},
		stateTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
		stateText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
		primaryButton: {
			backgroundColor: colors.accent,
			borderRadius: 14,
			minHeight: 48,
			paddingHorizontal: 20,
			alignItems: 'center',
			justifyContent: 'center',
			marginTop: 10,
			alignSelf: 'stretch',
		},
		primaryButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '600' },
		pressed: { opacity: 0.8 },
		errorBanner: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: 12,
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			backgroundColor: colors.errorBackground,
			paddingHorizontal: 14,
			paddingVertical: 10,
		},
		errorBannerText: { color: colors.errorText, fontSize: 13, lineHeight: 18, flex: 1 },
		bannerAction: { color: colors.focus, fontSize: 13, fontWeight: '700' },
		card: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 24,
			overflow: 'hidden',
			padding: 20,
			gap: 16,
		},
		cardHeader: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: 14,
			backgroundColor: colors.surfaceSoft,
			marginHorizontal: -20,
			marginTop: -20,
			paddingHorizontal: 20,
			paddingVertical: 20,
			borderBottomColor: colors.border,
			borderBottomWidth: 1,
		},
		avatar: {
			width: 58,
			height: 58,
			borderRadius: 18,
			backgroundColor: colors.accent,
			alignItems: 'center',
			justifyContent: 'center',
		},
		avatarText: { color: colors.accentText, fontSize: 19, fontWeight: '800' },
		identity: { flex: 1, minWidth: 0, gap: 4 },
		roleEyebrow: {
			color: colors.focus,
			fontSize: 10,
			fontWeight: '700',
			letterSpacing: 1.8,
			textTransform: 'uppercase',
		},
		name: { color: colors.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
		badges: {
			flexDirection: 'row',
			alignItems: 'center',
			flexWrap: 'wrap',
			gap: 8,
			marginTop: 2,
		},
		employeeCode: { color: colors.subtle, fontSize: 12, fontFamily: 'monospace' },
		statusBadge: {
			borderRadius: 999,
			borderWidth: 1,
			paddingHorizontal: 9,
			paddingVertical: 4,
		},
		statusActive: {
			backgroundColor: colors.successBackground,
			borderColor: colors.successBorder,
		},
		statusInactive: { backgroundColor: colors.surfaceSoft, borderColor: colors.border },
		statusText: { fontSize: 11, fontWeight: '700' },
		statusTextActive: { color: colors.successText },
		statusTextInactive: { color: colors.subtle },
		details: { gap: 0 },
		field: { paddingVertical: 12, gap: 4 },
		fieldDivider: { borderBottomColor: colors.divider, borderBottomWidth: 1 },
		fieldLabel: {
			color: colors.subtle,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 1,
			textTransform: 'uppercase',
		},
		fieldValue: { color: colors.text, fontSize: 15, fontWeight: '500' },
		qrSection: {
			gap: 8,
			alignItems: 'center',
			borderRadius: 24,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			paddingHorizontal: 16,
			paddingVertical: 20,
		},
		qrTitle: {
			color: colors.subtle,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 1,
			textTransform: 'uppercase',
		},
		qrHint: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
		qrFrame: {
			marginTop: 8,
			padding: 16,
			borderRadius: 20,
			backgroundColor: '#ffffff',
			borderWidth: 1,
			borderColor: colors.border,
			alignItems: 'center',
			justifyContent: 'center',
		},
		qrState: { alignItems: 'center', gap: 10, padding: 8 },
		qrStateText: { color: colors.muted, fontSize: 13, textAlign: 'center' },
		qrErrorText: {
			color: colors.errorText,
			fontSize: 12,
			lineHeight: 18,
			textAlign: 'center',
		},
		qrRetryButton: {
			minHeight: 40,
			paddingHorizontal: 14,
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			alignItems: 'center',
			justifyContent: 'center',
		},
		qrRetryText: { color: colors.text, fontSize: 13, fontWeight: '600' },
		qrValue: {
			color: colors.subtle,
			fontSize: 11,
			lineHeight: 17,
			fontFamily: 'monospace',
			textAlign: 'center',
		},
		locationError: {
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
		cardFooter: {
			backgroundColor: colors.surfaceSoft,
			marginHorizontal: -20,
			marginBottom: -20,
			paddingHorizontal: 20,
			paddingVertical: 14,
			borderTopColor: colors.border,
			borderTopWidth: 1,
		},
		footerText: { color: colors.subtle, fontSize: 12, lineHeight: 18 },
		skeletonBlock: {
			backgroundColor: colors.surfaceSoft,
			borderRadius: 14,
			padding: 14,
			gap: 10,
		},
		skeletonLine: { height: 12, borderRadius: 999, backgroundColor: colors.border },
		skeletonWide: { width: '78%' },
		skeletonMedium: { width: '52%' },
	});
}
