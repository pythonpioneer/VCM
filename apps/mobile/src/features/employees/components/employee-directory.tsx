import {
	canCreateEmployees,
	canGenerateQrCodes,
	EMPLOYEE_FORM_LIMITS,
	type Employee,
	type LocationListItem,
	normalizeEmployeeFilters,
} from '@vcm/shared/contracts';
import { useEffect, useMemo, useState } from 'react';
import {
	ActivityIndicator,
	FlatList,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { useLocations } from '@/features/locations/hooks/use-locations';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service';
import { QrCodeModal } from '@/features/qr/components/qr-code-modal';
import { useTheme } from '@/theme/theme-provider';
import { useEmployees } from '../hooks/use-employees';
import { getEmployeeListErrorMessage } from '../services/employee.service';
import { CreateEmployeeModal } from './create-employee-modal';
import { RoleBadge } from './role-badge';

const SEARCH_DEBOUNCE_MS = 300;
const SKELETON_KEYS = ['one', 'two', 'three'];

type DirectoryStyles = ReturnType<typeof makeStyles>;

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

export function EmployeeDirectory() {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const session = useAuthSession();
	const [searchInput, setSearchInput] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const [locationCode, setLocationCode] = useState('');
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [qrEmployee, setQrEmployee] = useState<Employee | undefined>(undefined);
	const [createdNotice, setCreatedNotice] = useState<string | undefined>(undefined);

	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearch(searchInput.trim());
		}, SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const filters = normalizeEmployeeFilters({ search: debouncedSearch, locationCode });
	const hasActiveFilters = filters.search !== undefined || filters.locationCode !== undefined;
	const employeesQuery = useEmployees(filters);
	const locationsQuery = useLocations();
	const employee = session.employee;
	const canCreate = employee !== null && canCreateEmployees(employee.role);
	const canGenerateQr = employee !== null && canGenerateQrCodes(employee.role);
	const locationOptions = locationsQuery.data?.locations ?? [];
	const locationMap = useMemo(
		() => new Map(locationOptions.map((location) => [location.id, location])),
		[locationOptions],
	);

	const employees = employeesQuery.data?.employees ?? [];
	const total = employeesQuery.data?.total ?? 0;
	const isInitialLoading = employeesQuery.isLoading;
	const hasInitialError = employeesQuery.isError && employeesQuery.data === undefined;
	const listData = isInitialLoading || hasInitialError ? [] : employees;

	function handleSearchChange(value: string) {
		setSearchInput(value);
		setCreatedNotice(undefined);
	}

	function handleClearFilters() {
		setSearchInput('');
		setDebouncedSearch('');
		setLocationCode('');
		setCreatedNotice(undefined);
	}

	function handleCreated(created: Employee) {
		setIsCreateOpen(false);
		setCreatedNotice(`Created ${created.name} (${created.employeeCode}).`);
	}

	function handleRefresh() {
		employeesQuery.refetch().catch(() => undefined);
		locationsQuery.refetch().catch(() => undefined);
	}

	const listHeader = (
		<View style={styles.headerContainer}>
			<View style={styles.titleRow}>
				<View style={styles.titleBlock}>
					<Text style={styles.eyebrow}>People</Text>
					<Text style={styles.pageTitle} accessibilityRole="header">
						Employees
					</Text>
					<Text style={styles.pageSubtitle}>
						Search and browse everyone working across VCM operations.
					</Text>
				</View>
				{canCreate && (
					<Pressable
						onPress={() => {
							setCreatedNotice(undefined);
							setIsCreateOpen(true);
						}}
						accessibilityRole="button"
						accessibilityLabel="Add employee"
						style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}
					>
						<Text style={styles.addButtonText}>+ Add</Text>
					</Pressable>
				)}
			</View>

			{createdNotice !== undefined && (
				<View style={styles.successBanner} accessibilityRole="alert">
					<Text style={styles.successBannerText}>{createdNotice}</Text>
					<Pressable
						onPress={() => setCreatedNotice(undefined)}
						accessibilityRole="button"
						accessibilityLabel="Dismiss confirmation"
						hitSlop={8}
					>
						<Text style={styles.dismissAction}>Dismiss</Text>
					</Pressable>
				</View>
			)}

			<View style={styles.filterCard}>
				<View style={styles.field}>
					<Text style={styles.filterLabel}>Search</Text>
					<View style={styles.searchContainer}>
						<TextInput
							style={styles.searchInput}
							value={searchInput}
							onChangeText={handleSearchChange}
							placeholder="Search by name or email"
							placeholderTextColor={colors.placeholder}
							autoCapitalize="none"
							autoCorrect={false}
							autoComplete="off"
							returnKeyType="search"
							maxLength={EMPLOYEE_FORM_LIMITS.searchMaxLength}
							onSubmitEditing={() => setDebouncedSearch(searchInput.trim())}
							accessibilityLabel="Search employees by name or email"
						/>
						{searchInput.length > 0 && (
							<Pressable
								onPress={() => handleSearchChange('')}
								accessibilityRole="button"
								accessibilityLabel="Clear search"
								hitSlop={8}
								style={styles.searchClear}
							>
								<Text style={styles.searchClearText}>×</Text>
							</Pressable>
						)}
					</View>
				</View>

				<View style={styles.field}>
					<Text style={styles.filterLabel}>Location</Text>
					{locationsQuery.isLoading && locationOptions.length === 0 ? (
						<View style={styles.inlineLoading}>
							<ActivityIndicator size="small" color={colors.accent} />
							<Text style={styles.helperText}>Loading locations…</Text>
						</View>
					) : null}
					{locationsQuery.isError && (
						<View style={styles.inlineErrorBanner} accessibilityRole="alert">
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
					{locationOptions.length > 0 && (
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.chipRow}
						>
							<FilterChip
								label="All locations"
								selected={locationCode === ''}
								onPress={() => {
									setLocationCode('');
									setCreatedNotice(undefined);
								}}
								styles={styles}
							/>
							{locationOptions.map((location) => (
								<FilterChip
									key={location.id}
									label={`${location.name} (${location.code})${location.isActive ? '' : ' · inactive'}`}
									selected={locationCode === location.code}
									onPress={() => {
										setLocationCode(location.code);
										setCreatedNotice(undefined);
									}}
									styles={styles}
								/>
							))}
						</ScrollView>
					)}
					{hasActiveFilters && (
						<Pressable
							onPress={handleClearFilters}
							accessibilityRole="button"
							accessibilityLabel="Clear search and location filters"
							style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
						>
							<Text style={styles.clearButtonText}>Clear filters</Text>
						</Pressable>
					)}
				</View>
			</View>

			<View style={styles.countRow}>
				{isInitialLoading ? (
					<Text style={styles.countText}>Loading employees…</Text>
				) : hasInitialError ? null : (
					<Text style={styles.countText} accessibilityLiveRegion="polite">
						{total} {total === 1 ? 'employee' : 'employees'}
						{employeesQuery.isFetching ? ' · Updating…' : ''}
					</Text>
				)}
				{employeesQuery.isFetching && !isInitialLoading && (
					<ActivityIndicator size="small" color={colors.accent} />
				)}
			</View>

			{employeesQuery.isError && employeesQuery.data !== undefined && (
				<View style={styles.errorBanner} accessibilityRole="alert">
					<Text style={styles.errorBannerText}>
						{getEmployeeListErrorMessage(employeesQuery.error)}
					</Text>
					<Pressable
						onPress={() => {
							employeesQuery.refetch().catch(() => undefined);
						}}
						accessibilityRole="button"
						accessibilityLabel="Retry loading employees"
						hitSlop={8}
					>
						<Text style={styles.bannerAction}>Retry</Text>
					</Pressable>
				</View>
			)}
		</View>
	);

	return (
		<View style={styles.screen}>
			<FlatList
				data={listData}
				keyExtractor={(item) => item.id}
				renderItem={({ item }) => (
					<EmployeeCard
						employee={item}
						locationLabel={getLocationLabel(item, locationMap, {
							isLoading: locationsQuery.isLoading,
							isError: locationsQuery.isError,
						})}
						styles={styles}
						canGenerateQr={canGenerateQr}
						onOpenQr={setQrEmployee}
					/>
				)}
				ListHeaderComponent={listHeader}
				ListEmptyComponent={
					isInitialLoading ? (
						<DirectorySkeleton styles={styles} />
					) : hasInitialError ? (
						<StateCard
							title="Employees could not be loaded"
							message={getEmployeeListErrorMessage(employeesQuery.error)}
							actionLabel="Try again"
							onAction={() => {
								employeesQuery.refetch().catch(() => undefined);
							}}
							styles={styles}
						/>
					) : employees.length === 0 ? (
						<StateCard
							title={
								hasActiveFilters
									? 'No employees match your filters'
									: 'No employees yet'
							}
							message={
								hasActiveFilters
									? 'Try a different name, email, or location.'
									: canCreate
										? 'Create the first employee to get started.'
										: 'Employees will appear here once they are added.'
							}
							actionLabel={hasActiveFilters ? 'Clear filters' : undefined}
							onAction={hasActiveFilters ? handleClearFilters : undefined}
							styles={styles}
						/>
					) : undefined
				}
				ItemSeparatorComponent={() => <View style={styles.separator} />}
				contentContainerStyle={styles.listContent}
				keyboardShouldPersistTaps="handled"
				keyboardDismissMode="on-drag"
				showsVerticalScrollIndicator={false}
				refreshControl={
					<RefreshControl
						refreshing={employeesQuery.isRefetching}
						onRefresh={handleRefresh}
						tintColor={colors.accent}
						colors={[colors.accent]}
					/>
				}
			/>

			{qrEmployee !== undefined && (
				<QrCodeModal
					target={{ kind: 'employee', employeeId: qrEmployee.id }}
					title={qrEmployee.name}
					subtitle="Print or scan this code to identify the employee during custody handover."
					details={[
						{ label: 'Name', value: qrEmployee.name },
						{ label: 'Employee code', value: qrEmployee.employeeCode, mono: true },
						{ label: 'Role', value: qrEmployee.role.replace(/_/g, ' ') },
					]}
					onClose={() => setQrEmployee(undefined)}
				/>
			)}
			{isCreateOpen && (
				<CreateEmployeeModal
					locations={locationOptions}
					isLocationsLoading={locationsQuery.isLoading}
					locationsError={
						locationsQuery.isError
							? getLocationsErrorMessage(locationsQuery.error)
							: undefined
					}
					onRetryLocations={() => {
						locationsQuery.refetch().catch(() => undefined);
					}}
					onClose={() => setIsCreateOpen(false)}
					onCreated={handleCreated}
				/>
			)}
		</View>
	);
}

function FilterChip({
	label,
	selected,
	onPress,
	styles,
}: {
	label: string;
	selected: boolean;
	onPress: () => void;
	styles: DirectoryStyles;
}) {
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityLabel={label}
			accessibilityState={{ selected }}
			style={({ pressed }) => [
				styles.chip,
				selected && styles.chipSelected,
				pressed && !selected && styles.pressed,
			]}
		>
			<Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{label}</Text>
		</Pressable>
	);
}

function EmployeeCard({
	employee,
	locationLabel,
	styles,
	canGenerateQr,
	onOpenQr,
}: {
	employee: Employee;
	locationLabel: string;
	styles: DirectoryStyles;
	canGenerateQr: boolean;
	onOpenQr: (employee: Employee) => void;
}) {
	const content = (
		<>
			<View style={styles.cardTop}>
				<View style={styles.cardIdentity}>
					<Text style={styles.cardName}>{employee.name}</Text>
					<Text style={styles.cardCode}>{employee.employeeCode}</Text>
				</View>
				<RoleBadge role={employee.role} />
			</View>
			<View style={styles.cardDetails}>
				<Text style={styles.cardEmail}>{employee.email}</Text>
				<Text style={styles.cardMeta}>{employee.phone ?? 'No phone'}</Text>
				<Text style={styles.cardMeta}>{locationLabel}</Text>
			</View>
			<View style={styles.cardFooter}>
				<View
					style={[
						styles.statusBadge,
						employee.isActive ? styles.statusActive : styles.statusInactive,
					]}
				>
					<Text
						style={[
							styles.statusText,
							employee.isActive ? styles.statusTextActive : styles.statusTextInactive,
						]}
					>
						{employee.isActive ? 'Active' : 'Inactive'}
					</Text>
				</View>
				{canGenerateQr && (
					<Pressable
						onPress={() => onOpenQr(employee)}
						accessibilityRole="button"
						accessibilityLabel={`Get info and QR code for ${employee.name}`}
						style={({ pressed }) => [styles.qrButton, pressed && styles.pressed]}
					>
						<Text style={styles.qrButtonText}>Get info / QR</Text>
					</Pressable>
				)}
			</View>
		</>
	);
	return <View style={styles.card}>{content}</View>;
}

function StateCard({
	title,
	message,
	actionLabel,
	onAction,
	styles,
}: {
	title: string;
	message: string;
	actionLabel?: string;
	onAction?: () => void;
	styles: DirectoryStyles;
}) {
	return (
		<View style={styles.stateCard}>
			<Text style={styles.stateTitle}>{title}</Text>
			<Text style={styles.stateText} accessibilityRole="alert">
				{message}
			</Text>
			{actionLabel !== undefined && onAction !== undefined && (
				<Pressable
					onPress={onAction}
					accessibilityRole="button"
					accessibilityLabel={actionLabel}
					style={({ pressed }) => [styles.stateButton, pressed && styles.pressed]}
				>
					<Text style={styles.stateButtonText}>{actionLabel}</Text>
				</Pressable>
			)}
		</View>
	);
}

function DirectorySkeleton({ styles }: { styles: DirectoryStyles }) {
	return (
		<View style={styles.skeletonList} accessibilityLabel="Loading employees">
			{SKELETON_KEYS.map((key) => (
				<View key={key} style={styles.skeletonCard}>
					<View style={[styles.skeletonLine, styles.skeletonWide]} />
					<View style={[styles.skeletonLine, styles.skeletonMedium]} />
					<View style={[styles.skeletonLine, styles.skeletonShort]} />
				</View>
			))}
		</View>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		screen: { flex: 1, backgroundColor: colors.background },
		listContent: { padding: 20, paddingBottom: 40 },
		headerContainer: { gap: 14, marginBottom: 2 },
		titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
		titleBlock: { flex: 1, minWidth: 0, gap: 3 },
		eyebrow: {
			color: colors.focus,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 2,
			textTransform: 'uppercase',
		},
		pageTitle: { color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
		pageSubtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 2 },
		addButton: {
			backgroundColor: colors.accent,
			borderRadius: 14,
			minHeight: 44,
			paddingHorizontal: 14,
			alignItems: 'center',
			justifyContent: 'center',
			marginTop: 16,
		},
		addButtonText: { color: colors.accentText, fontSize: 13, fontWeight: '700' },
		pressed: { opacity: 0.78 },
		successBanner: {
			flexDirection: 'row',
			alignItems: 'center',
			gap: 12,
			borderRadius: 14,
			borderWidth: 1,
			borderColor: colors.successBorder,
			backgroundColor: colors.successBackground,
			paddingHorizontal: 14,
			paddingVertical: 10,
		},
		successBannerText: { color: colors.successText, fontSize: 13, lineHeight: 19, flex: 1 },
		dismissAction: { color: colors.successText, fontSize: 12, fontWeight: '700' },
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
		errorBannerText: { color: colors.errorText, fontSize: 13, lineHeight: 19, flex: 1 },
		bannerAction: { color: colors.focus, fontSize: 13, fontWeight: '700' },
		filterCard: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 20,
			padding: 14,
			gap: 12,
		},
		field: { gap: 6 },
		filterLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
		searchContainer: { justifyContent: 'center' },
		searchInput: {
			backgroundColor: colors.inputBackground,
			borderColor: colors.inputBorder,
			borderWidth: 1,
			borderRadius: 13,
			color: colors.text,
			fontSize: 15,
			minHeight: 46,
			paddingLeft: 14,
			paddingRight: 44,
			paddingVertical: 10,
		},
		searchClear: {
			position: 'absolute',
			right: 4,
			top: 0,
			bottom: 0,
			width: 40,
			alignItems: 'center',
			justifyContent: 'center',
		},
		searchClearText: { color: colors.muted, fontSize: 22, lineHeight: 24 },
		inlineLoading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
		helperText: { color: colors.subtle, fontSize: 12, lineHeight: 18 },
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
		chipRow: { gap: 8, paddingRight: 8 },
		chip: {
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surfaceSoft,
			borderRadius: 999,
			minHeight: 38,
			paddingHorizontal: 13,
			alignItems: 'center',
			justifyContent: 'center',
		},
		chipSelected: { backgroundColor: colors.accent, borderColor: colors.accent },
		chipLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		chipLabelSelected: { color: colors.accentText },
		clearButton: {
			alignSelf: 'flex-start',
			minHeight: 40,
			borderRadius: 11,
			borderWidth: 1,
			borderColor: colors.border,
			paddingHorizontal: 13,
			alignItems: 'center',
			justifyContent: 'center',
			marginTop: 2,
		},
		clearButtonText: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
		countRow: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			minHeight: 22,
			gap: 8,
		},
		countText: { color: colors.muted, fontSize: 13, flex: 1 },
		card: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 20,
			padding: 16,
			gap: 10,
		},
		cardTop: {
			flexDirection: 'row',
			alignItems: 'flex-start',
			justifyContent: 'space-between',
			gap: 10,
		},
		cardIdentity: { flex: 1, minWidth: 0, gap: 2 },
		cardName: { color: colors.text, fontSize: 16, fontWeight: '700' },
		cardCode: { color: colors.subtle, fontSize: 12, fontFamily: 'monospace' },
		cardDetails: { gap: 3 },
		cardEmail: { color: colors.textSecondary, fontSize: 14, lineHeight: 20 },
		cardMeta: { color: colors.subtle, fontSize: 13, lineHeight: 19 },
		cardFooter: {
			borderTopColor: colors.divider,
			borderTopWidth: 1,
			paddingTop: 10,
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 12,
		},
		qrButton: {
			minHeight: 40,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 11,
			backgroundColor: colors.surfaceSoft,
			alignItems: 'center',
			justifyContent: 'center',
			paddingHorizontal: 12,
		},
		qrButtonText: { fontSize: 12, fontWeight: '700', color: colors.accent },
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
		separator: { height: 10 },
		stateCard: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderStyle: 'dashed',
			borderRadius: 20,
			padding: 24,
			alignItems: 'center',
			gap: 8,
		},
		stateTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
		stateText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
		stateButton: {
			backgroundColor: colors.accent,
			borderRadius: 14,
			minHeight: 46,
			paddingHorizontal: 18,
			alignItems: 'center',
			justifyContent: 'center',
			marginTop: 8,
			alignSelf: 'stretch',
		},
		stateButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '600' },
		skeletonList: { gap: 10, paddingTop: 2 },
		skeletonCard: {
			backgroundColor: colors.surface,
			borderColor: colors.border,
			borderWidth: 1,
			borderRadius: 20,
			padding: 16,
			gap: 10,
		},
		skeletonLine: { height: 12, borderRadius: 999, backgroundColor: colors.border },
		skeletonWide: { width: '62%' },
		skeletonMedium: { width: '44%' },
		skeletonShort: { width: '28%' },
	});
}
