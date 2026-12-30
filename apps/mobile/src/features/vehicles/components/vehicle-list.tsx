import {
	canCreateVehicles,
	canGenerateVehicleQr,
	canReadVehicleHistory,
	normalizeRegistrationNumber,
	normalizeVehicleFilters,
	REGISTRATION_NUMBER_VALIDATION_MESSAGE,
	VEHICLE_STATUS_LABELS,
	type VehicleFilters,
	type VehicleListItem,
	type VehicleSortBy,
	type VehicleSortOrder,
	type VehicleStatus,
} from '@vcm/shared/contracts';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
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
import { useVehicles } from '../hooks/use-vehicles';
import { getVehicleListErrorMessage } from '../services/vehicle.service';
import { CreateVehicleModal } from './create-vehicle-modal';

const SEARCH_DEBOUNCE_MS = 300;
const SKELETON_KEYS = ['one', 'two', 'three', 'four'];
type Styles = ReturnType<typeof makeStyles>;

const STATUS_TONE: Record<VehicleStatus, { light: string; dark: string; background: string }> = {
	PROCURED: { light: '#0369a1', dark: '#bae6fd', background: 'rgba(14, 165, 233, 0.12)' },
	IN_TRANSIT: { light: '#b45309', dark: '#fde68a', background: 'rgba(245, 158, 11, 0.12)' },
	IN_INVENTORY: { light: '#047857', dark: '#a7f3d0', background: 'rgba(16, 185, 129, 0.12)' },
	UNDER_REPAIR: { light: '#be123c', dark: '#fecdd3', background: 'rgba(244, 63, 94, 0.12)' },
	SOLD: { light: '#475569', dark: '#cbd5e1', background: 'rgba(100, 116, 139, 0.12)' },
};

function getVehicleName(vehicle: VehicleListItem): string {
	const parts = [vehicle.brand, vehicle.model, vehicle.variant].filter(
		(part): part is string => typeof part === 'string' && part.trim().length > 0,
	);
	return parts.length > 0 ? parts.join(' ') : vehicle.vehicleCode;
}
function formatLocation(name: string | null): string {
	return name && name.trim().length > 0 ? name : 'Not assigned';
}
function formatCustodian(name: string | null): string {
	return name && name.trim().length > 0 ? name : 'Unassigned';
}
function formatValue(value: string | null): string {
	return value && value.trim().length > 0 ? value : '—';
}
function formatDate(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
function toIsoStartOfDay(value: string): string | undefined {
	if (!value) return undefined;
	const date = new Date(`${value}T00:00:00.000Z`);
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
function toIsoEndOfDay(value: string): string | undefined {
	if (!value) return undefined;
	const date = new Date(`${value}T23:59:59.999Z`);
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function StatusBadge({ status, styles }: { status: VehicleStatus; styles: Styles }) {
	const { theme } = useTheme();
	const tone = STATUS_TONE[status];
	return (
		<View
			style={[
				styles.statusBadge,
				{ backgroundColor: tone.background, borderColor: tone.background },
			]}
		>
			<Text
				style={[
					styles.statusBadgeText,
					{ color: theme === 'dark' ? tone.dark : tone.light },
				]}
			>
				{VEHICLE_STATUS_LABELS[status]}
			</Text>
		</View>
	);
}

export function VehicleList() {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const session = useAuthSession();
	const router = useRouter();
	const [searchInput, setSearchInput] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');
	const [locationCode, setLocationCode] = useState('');
	const [addedBy, setAddedBy] = useState('');
	const [addedFromDate, setAddedFromDate] = useState('');
	const [addedToDate, setAddedToDate] = useState('');
	const [sortBy, setSortBy] = useState<VehicleSortBy>('createdAt');
	const [sortOrder, setSortOrder] = useState<VehicleSortOrder>('desc');
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [qrVehicle, setQrVehicle] = useState<VehicleListItem | undefined>(undefined);
	const [createdNotice, setCreatedNotice] = useState<string | undefined>(undefined);

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const filters: VehicleFilters = normalizeVehicleFilters({
		search: debouncedSearch,
		locationCode,
		addedBy,
		addedFrom: toIsoStartOfDay(addedFromDate),
		addedTo: toIsoEndOfDay(addedToDate),
		sortBy,
		sortOrder,
	});
	const hasActiveFilters = Boolean(
		filters.search ||
			filters.locationCode ||
			filters.addedBy ||
			filters.addedFrom ||
			filters.addedTo ||
			filters.sortBy !== undefined ||
			filters.sortOrder !== undefined,
	);
	const vehiclesQuery = useVehicles(filters);
	const locationsQuery = useLocations();
	const vehicles = vehiclesQuery.data?.vehicles ?? [];
	const total = vehiclesQuery.data?.total ?? 0;
	const isInitialLoading = vehiclesQuery.isLoading;
	const hasInitialError = vehiclesQuery.isError && vehiclesQuery.data === undefined;
	const listData = isInitialLoading || hasInitialError ? [] : vehicles;
	const employee = session.employee;
	const canCreate = employee !== null && canCreateVehicles(employee.role);
	const canGenerateQr = employee !== null && canGenerateVehicleQr(employee.role);
	const canViewHistory = employee !== null && canReadVehicleHistory(employee.role);
	const locationOptions = locationsQuery.data?.locations ?? [];

	function handleRefresh() {
		vehiclesQuery.refetch().catch(() => undefined);
		locationsQuery.refetch().catch(() => undefined);
	}
	function clearFilters() {
		setSearchInput('');
		setDebouncedSearch('');
		setLocationCode('');
		setAddedBy('');
		setAddedFromDate('');
		setAddedToDate('');
		setSortBy('createdAt');
		setSortOrder('desc');
	}

	const listHeader = (
		<View style={styles.headerContainer}>
			<View style={styles.titleRow}>
				<View style={styles.titleBlock}>
					<Text style={styles.eyebrow}>Fleet</Text>
					<Text style={styles.pageTitle} accessibilityRole="header">
						Vehicles
					</Text>
					<Text style={styles.pageSubtitle}>
						Track vehicle inventory, current location, and custody at a glance.
					</Text>
				</View>
				{canCreate && (
					<Pressable
						onPress={() => {
							setCreatedNotice(undefined);
							setIsCreateOpen(true);
						}}
						accessibilityRole="button"
						accessibilityLabel="Add vehicle"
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

			{canViewHistory && (
				<HistoryLookup
					styles={styles}
					colors={colors}
					onOpen={(registrationNumber) =>
						router.push({
							pathname: '/(app)/vehicles/history',
							params: { registrationNumber },
						})
					}
				/>
			)}

			<View style={styles.filterCard}>
				<View style={styles.field}>
					<Text style={styles.filterLabel}>Search</Text>
					<TextInput
						style={styles.input}
						value={searchInput}
						onChangeText={(v) => {
							setSearchInput(v);
							setCreatedNotice(undefined);
						}}
						placeholder="Name, code, chassis, reg..."
						placeholderTextColor={colors.placeholder}
						autoCapitalize="none"
						autoCorrect={false}
						returnKeyType="search"
						onSubmitEditing={() => setDebouncedSearch(searchInput.trim())}
					/>
				</View>
				<View style={styles.field}>
					<Text style={styles.filterLabel}>Added by</Text>
					<TextInput
						style={styles.input}
						value={addedBy}
						onChangeText={(v) => {
							setAddedBy(v);
							setCreatedNotice(undefined);
						}}
						placeholder="Employee name"
						placeholderTextColor={colors.placeholder}
						autoCapitalize="words"
						autoCorrect={false}
					/>
				</View>
				<View style={styles.rowFields}>
					<View style={styles.halfField}>
						<Text style={styles.filterLabel}>From (YYYY-MM-DD)</Text>
						<TextInput
							style={styles.input}
							value={addedFromDate}
							onChangeText={setAddedFromDate}
							placeholder="2026-01-01"
							placeholderTextColor={colors.placeholder}
							autoCapitalize="none"
							autoCorrect={false}
						/>
					</View>
					<View style={styles.halfField}>
						<Text style={styles.filterLabel}>To (YYYY-MM-DD)</Text>
						<TextInput
							style={styles.input}
							value={addedToDate}
							onChangeText={setAddedToDate}
							placeholder="2026-12-31"
							placeholderTextColor={colors.placeholder}
							autoCapitalize="none"
							autoCorrect={false}
						/>
					</View>
				</View>
				<View style={styles.field}>
					<Text style={styles.filterLabel}>Location</Text>
					{locationsQuery.isError && locationsQuery.data === undefined ? (
						<View style={styles.inlineErrorBanner} accessibilityRole="alert">
							<Text style={styles.errorBannerText}>
								{getLocationsErrorMessage(locationsQuery.error)}
							</Text>
							<Pressable
								onPress={() => {
									locationsQuery.refetch().catch(() => undefined);
								}}
								accessibilityRole="button"
								hitSlop={8}
							>
								<Text style={styles.bannerAction}>Retry</Text>
							</Pressable>
						</View>
					) : (
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.chipRow}
						>
							<FilterChip
								label={locationsQuery.isLoading ? 'Loading…' : 'All locations'}
								selected={locationCode === ''}
								onPress={() => setLocationCode('')}
								styles={styles}
							/>
							{locationOptions.map((location) => (
								<FilterChip
									key={location.id}
									label={`${location.name} (${location.code})`}
									selected={locationCode === location.code}
									onPress={() => setLocationCode(location.code)}
									styles={styles}
								/>
							))}
						</ScrollView>
					)}
				</View>
				<View style={styles.rowFields}>
					<View style={styles.halfField}>
						<Text style={styles.filterLabel}>Sort by</Text>
						<View style={styles.chipRowWrap}>
							<FilterChip
								label="Date added"
								selected={sortBy === 'createdAt'}
								onPress={() => setSortBy('createdAt')}
								styles={styles}
							/>
							<FilterChip
								label="Name"
								selected={sortBy === 'vehicleName'}
								onPress={() => setSortBy('vehicleName')}
								styles={styles}
							/>
						</View>
					</View>
					<View style={styles.halfField}>
						<Text style={styles.filterLabel}>Order</Text>
						<View style={styles.chipRowWrap}>
							<FilterChip
								label="Desc"
								selected={sortOrder === 'desc'}
								onPress={() => setSortOrder('desc')}
								styles={styles}
							/>
							<FilterChip
								label="Asc"
								selected={sortOrder === 'asc'}
								onPress={() => setSortOrder('asc')}
								styles={styles}
							/>
						</View>
					</View>
				</View>
				{hasActiveFilters && (
					<Pressable
						onPress={clearFilters}
						accessibilityRole="button"
						accessibilityLabel="Clear filters"
						style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}
					>
						<Text style={styles.clearButtonText}>Clear filters</Text>
					</Pressable>
				)}
			</View>

			<View style={styles.countRow}>
				{isInitialLoading ? (
					<Text style={styles.countText}>Loading vehicles…</Text>
				) : hasInitialError ? null : (
					<Text style={styles.countText} accessibilityLiveRegion="polite">
						{total} {total === 1 ? 'vehicle' : 'vehicles'}
						{vehiclesQuery.isFetching ? ' · Updating…' : ''}
					</Text>
				)}
				{!isInitialLoading && vehiclesQuery.data !== undefined && (
					<Pressable
						onPress={handleRefresh}
						accessibilityRole="button"
						accessibilityLabel="Refresh vehicles"
						style={({ pressed }) => [styles.refreshButton, pressed && styles.pressed]}
					>
						<Text style={styles.refreshButtonText}>Refresh</Text>
					</Pressable>
				)}
			</View>

			{vehiclesQuery.isError && vehiclesQuery.data !== undefined && (
				<View style={styles.errorBanner} accessibilityRole="alert">
					<Text style={styles.errorBannerText}>
						{getVehicleListErrorMessage(vehiclesQuery.error)}
					</Text>
					<Pressable
						onPress={handleRefresh}
						accessibilityRole="button"
						accessibilityLabel="Retry"
						hitSlop={8}
					>
						<Text style={styles.bannerAction}>Retry</Text>
					</Pressable>
				</View>
			)}

			{hasInitialError && (
				<View style={styles.stateCard}>
					<Text style={styles.stateTitle}>Vehicles could not be loaded</Text>
					<Text style={styles.stateText} accessibilityRole="alert">
						{getVehicleListErrorMessage(vehiclesQuery.error)}
					</Text>
					<Pressable
						onPress={handleRefresh}
						accessibilityRole="button"
						accessibilityLabel="Try loading vehicles again"
						style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
					>
						<Text style={styles.primaryButtonText}>Try again</Text>
					</Pressable>
				</View>
			)}
		</View>
	);

	return (
		<>
			<FlatList
				style={styles.list}
				contentContainerStyle={styles.content}
				data={listData}
				keyExtractor={(item) => item.id}
				renderItem={({ item }) => (
					<VehicleCard
						vehicle={item}
						styles={styles}
						canGenerateQr={canGenerateQr}
						canViewHistory={canViewHistory}
						onOpenQr={setQrVehicle}
						onOpenHistory={(vehicle) =>
							router.push({
								pathname: '/(app)/vehicles/history',
								params: { id: vehicle.id },
							})
						}
					/>
				)}
				ListHeaderComponent={listHeader}
				ListEmptyComponent={
					isInitialLoading ? (
						<View style={styles.skeletonList}>
							{SKELETON_KEYS.map((key) => (
								<VehicleSkeleton key={key} styles={styles} />
							))}
						</View>
					) : hasInitialError ? (
						<View />
					) : (
						<View style={styles.emptyCard}>
							<Text style={styles.emptyTitle}>
								{hasActiveFilters
									? 'No vehicles match your filters'
									: 'No vehicles found'}
							</Text>
							<Text style={styles.emptyText}>
								{hasActiveFilters
									? 'Try a different search, location, date range, or sort.'
									: 'Vehicles available to your role and location will appear here.'}
							</Text>
						</View>
					)
				}
				refreshControl={
					<RefreshControl
						refreshing={vehiclesQuery.isRefetching}
						onRefresh={handleRefresh}
						tintColor={colors.accent}
						colors={[colors.accent]}
					/>
				}
				keyboardDismissMode="on-drag"
			/>
			{qrVehicle !== undefined && qrVehicle.registrationNumber && (
				<QrCodeModal
					target={{ kind: 'vehicle', registrationNumber: qrVehicle.registrationNumber }}
					title={getVehicleName(qrVehicle)}
					subtitle="Print this code and stick it on the vehicle. Scanning it starts the verified custody flow for this vehicle."
					details={[
						{ label: 'Vehicle', value: getVehicleName(qrVehicle) },
						{ label: 'Code', value: qrVehicle.vehicleCode, mono: true },
						{
							label: 'Registration',
							value: formatValue(qrVehicle.registrationNumber),
							mono: true,
						},
						{ label: 'Status', value: VEHICLE_STATUS_LABELS[qrVehicle.status] },
					]}
					onClose={() => setQrVehicle(undefined)}
				/>
			)}
			{isCreateOpen && (
				<CreateVehicleModal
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
					onCreated={(vehicle) => {
						setIsCreateOpen(false);
						setCreatedNotice(
							`Created ${vehicle.vehicleCode} (${vehicle.brand} ${vehicle.model}).`,
						);
					}}
				/>
			)}
		</>
	);
}

function HistoryLookup({
	styles,
	colors,
	onOpen,
}: {
	styles: Styles;
	colors: ReturnType<typeof useTheme>['colors'];
	onOpen: (registrationNumber: string) => void;
}) {
	const [registrationNumber, setRegistrationNumber] = useState('');
	const normalized = normalizeRegistrationNumber(registrationNumber);
	const showError = registrationNumber.trim().length > 0 && normalized === null;
	return (
		<View style={styles.filterCard}>
			<Text style={styles.filterLabel}>Open custody history by registration</Text>
			<TextInput
				style={styles.input}
				value={registrationNumber}
				onChangeText={setRegistrationNumber}
				placeholder="Enter registration number"
				placeholderTextColor={colors.placeholder}
				autoCapitalize="characters"
				autoCorrect={false}
			/>
			{showError && (
				<Text
					style={[styles.helperHint, { color: colors.errorText }]}
					accessibilityRole="alert"
				>
					{REGISTRATION_NUMBER_VALIDATION_MESSAGE}.
				</Text>
			)}
			<Pressable
				onPress={() => {
					if (normalized === null) return;
					onOpen(normalized);
				}}
				disabled={normalized === null}
				accessibilityRole="button"
				accessibilityLabel="Open custody history"
				accessibilityState={{ disabled: normalized === null }}
				style={({ pressed }) => [
					styles.primaryButton,
					normalized === null && { opacity: 0.5 },
					pressed && styles.pressed,
				]}
			>
				<Text style={styles.primaryButtonText}>View history</Text>
			</Pressable>
			<Text style={styles.helperHint}>
				Admin/Operations only. Use registration when QR is unavailable.
			</Text>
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
	styles: Styles;
}) {
	return (
		<Pressable
			onPress={onPress}
			accessibilityRole="button"
			accessibilityState={{ selected }}
			style={({ pressed }) => [
				styles.chip,
				selected && styles.chipSelected,
				pressed && styles.pressed,
			]}
		>
			<Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
		</Pressable>
	);
}

function VehicleCard({
	vehicle,
	styles,
	canGenerateQr,
	canViewHistory,
	onOpenQr,
	onOpenHistory,
}: {
	vehicle: VehicleListItem;
	styles: Styles;
	canGenerateQr: boolean;
	canViewHistory: boolean;
	onOpenQr: (vehicle: VehicleListItem) => void;
	onOpenHistory: (vehicle: VehicleListItem) => void;
}) {
	const qrEnabled =
		canGenerateQr &&
		typeof vehicle.registrationNumber === 'string' &&
		vehicle.registrationNumber.trim().length > 0;
	const content = (
		<>
			<View style={styles.cardTop}>
				<View style={styles.cardNameBlock}>
					<Text style={styles.cardTitle} numberOfLines={2}>
						{getVehicleName(vehicle)}
					</Text>
					<Text style={styles.cardCode} numberOfLines={1}>
						{vehicle.vehicleCode}
					</Text>
				</View>
				<View style={styles.cardTopRight}>
					<StatusBadge status={vehicle.status} styles={styles} />
					{canViewHistory && (
						<Pressable
							onPress={() => onOpenHistory(vehicle)}
							accessibilityRole="button"
							accessibilityLabel={`View custody history for ${getVehicleName(vehicle)}`}
							style={({ pressed }) => [
								styles.historyButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.historyButtonText}>History</Text>
						</Pressable>
					)}
				</View>
			</View>
			<View style={styles.detailGrid}>
				<Detail
					label="Registration"
					value={formatValue(vehicle.registrationNumber)}
					styles={styles}
				/>
				<Detail label="Chassis" value={vehicle.chassisNumber} styles={styles} mono />
				<Detail
					label="Location"
					value={formatLocation(vehicle.currentLocationName)}
					styles={styles}
				/>
				<Detail
					label="Custodian"
					value={formatCustodian(vehicle.currentCustodianName)}
					styles={styles}
				/>
				<Detail
					label="Added"
					value={`${formatDate(vehicle.createdAt)} · ${vehicle.registeredByPersonName}`}
					styles={styles}
				/>
			</View>
			{canGenerateQr &&
				(qrEnabled ? (
					<Pressable
						onPress={() => onOpenQr(vehicle)}
						accessibilityRole="button"
						accessibilityLabel={`Generate QR code for ${getVehicleName(vehicle)}`}
						style={({ pressed }) => [styles.qrButton, pressed && styles.pressed]}
					>
						<Text style={styles.qrButtonText}>Generate QR code</Text>
					</Pressable>
				) : (
					<Text style={styles.qrHint}>Registration required for QR</Text>
				))}
		</>
	);

	return <View style={styles.card}>{content}</View>;
}

function Detail({
	label,
	value,
	styles,
	mono = false,
}: {
	label: string;
	value: string;
	styles: Styles;
	mono?: boolean;
}) {
	return (
		<View style={styles.detailItem}>
			<Text style={styles.detailLabel}>{label}</Text>
			<Text style={[styles.detailValue, mono && styles.mono]} numberOfLines={2}>
				{value}
			</Text>
		</View>
	);
}

function VehicleSkeleton({ styles }: { styles: Styles }) {
	return (
		<View
			style={styles.skeletonCard}
			accessibilityElementsHidden
			importantForAccessibility="no-hide-descendants"
		>
			<View style={styles.skeletonLineLg} />
			<View style={styles.skeletonLineSm} />
			<View style={styles.skeletonRow}>
				<View style={styles.skeletonChip} />
				<View style={styles.skeletonChip} />
			</View>
		</View>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		list: { flex: 1, backgroundColor: colors.background },
		content: { padding: 16, gap: 12, paddingBottom: 32 },
		headerContainer: { gap: 14, marginBottom: 4 },
		titleRow: {
			flexDirection: 'row',
			justifyContent: 'space-between',
			alignItems: 'flex-start',
			gap: 12,
		},
		titleBlock: { gap: 4, flex: 1 },
		eyebrow: {
			color: colors.accent,
			fontSize: 11,
			fontWeight: '800',
			letterSpacing: 1.8,
			textTransform: 'uppercase',
		},
		pageTitle: { color: colors.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.4 },
		pageSubtitle: {
			color: colors.subtle,
			fontSize: 14,
			lineHeight: 21,
			maxWidth: 560,
			marginTop: 2,
		},
		addButton: {
			backgroundColor: colors.accent,
			borderRadius: 12,
			paddingHorizontal: 14,
			paddingVertical: 11,
			minHeight: 44,
			justifyContent: 'center',
		},
		addButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
		successBanner: {
			flexDirection: 'row',
			alignItems: 'flex-start',
			justifyContent: 'space-between',
			gap: 10,
			backgroundColor: colors.successBackground,
			borderWidth: 1,
			borderColor: colors.successBorder,
			borderRadius: 12,
			paddingHorizontal: 14,
			paddingVertical: 10,
		},
		successBannerText: { color: colors.successText, fontSize: 13, lineHeight: 18, flex: 1 },
		dismissAction: {
			color: colors.successText,
			fontSize: 12,
			fontWeight: '700',
			textDecorationLine: 'underline',
		},
		filterCard: {
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 16,
			padding: 14,
			gap: 12,
		},
		field: { gap: 6 },
		rowFields: { flexDirection: 'row', gap: 10 },
		halfField: { flex: 1, gap: 6 },
		filterLabel: { color: colors.muted, fontSize: 13, fontWeight: '600' },
		input: {
			minHeight: 44,
			borderWidth: 1,
			borderColor: colors.inputBorder,
			borderRadius: 12,
			paddingHorizontal: 12,
			paddingVertical: 10,
			fontSize: 14,
			color: colors.text,
			backgroundColor: colors.inputBackground,
		},
		chipRow: { gap: 8, paddingVertical: 2 },
		chipRowWrap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
		chip: {
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 999,
			paddingHorizontal: 12,
			paddingVertical: 8,
			backgroundColor: colors.surfaceSoft,
		},
		chipSelected: { borderColor: colors.accent, backgroundColor: colors.inputBackground },
		chipText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
		chipTextSelected: { color: colors.accent },
		clearButton: {
			alignSelf: 'flex-start',
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 10,
			paddingHorizontal: 12,
			paddingVertical: 10,
			backgroundColor: colors.surface,
		},
		clearButtonText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
		countRow: {
			flexDirection: 'row',
			justifyContent: 'space-between',
			alignItems: 'center',
			gap: 12,
		},
		countText: { color: colors.muted, fontSize: 13 },
		refreshButton: {
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 10,
			paddingHorizontal: 12,
			paddingVertical: 8,
			backgroundColor: colors.surface,
		},
		refreshButtonText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
		errorBanner: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 10,
			backgroundColor: colors.errorBackground,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			borderRadius: 12,
			paddingHorizontal: 14,
			paddingVertical: 10,
		},
		errorBannerText: { color: colors.errorText, fontSize: 13, lineHeight: 18, flex: 1 },
		bannerAction: {
			color: colors.errorText,
			fontSize: 13,
			fontWeight: '700',
			textDecorationLine: 'underline',
		},
		inlineErrorBanner: {
			flexDirection: 'row',
			alignItems: 'center',
			justifyContent: 'space-between',
			gap: 10,
			backgroundColor: colors.errorBackground,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			borderRadius: 12,
			paddingHorizontal: 12,
			paddingVertical: 10,
		},
		stateCard: {
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 20,
			padding: 22,
			alignItems: 'center',
			gap: 8,
		},
		stateTitle: { color: colors.text, fontSize: 17, fontWeight: '700', textAlign: 'center' },
		stateText: { color: colors.muted, fontSize: 14, lineHeight: 21, textAlign: 'center' },
		primaryButton: {
			marginTop: 6,
			backgroundColor: colors.accent,
			borderRadius: 12,
			minHeight: 46,
			paddingHorizontal: 18,
			alignItems: 'center',
			justifyContent: 'center',
		},
		primaryButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
		pressed: { opacity: 0.82 },
		skeletonList: { gap: 12 },
		skeletonCard: {
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 20,
			padding: 16,
			gap: 10,
		},
		skeletonLineLg: {
			height: 16,
			width: '65%',
			borderRadius: 6,
			backgroundColor: colors.surfaceSoft,
		},
		skeletonLineSm: {
			height: 12,
			width: '35%',
			borderRadius: 6,
			backgroundColor: colors.surfaceSoft,
		},
		skeletonRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
		skeletonChip: {
			height: 28,
			width: 96,
			borderRadius: 999,
			backgroundColor: colors.surfaceSoft,
		},
		emptyCard: {
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderStyle: 'dashed',
			borderRadius: 20,
			padding: 28,
			alignItems: 'center',
			gap: 8,
		},
		emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '700', textAlign: 'center' },
		emptyText: { color: colors.subtle, fontSize: 14, lineHeight: 21, textAlign: 'center' },
		qrHint: { marginTop: 4, fontSize: 12, color: colors.muted },
		qrButton: {
			minHeight: 42,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 12,
			backgroundColor: colors.surfaceSoft,
			alignItems: 'center',
			justifyContent: 'center',
			paddingHorizontal: 14,
		},
		qrButtonText: { fontSize: 13, fontWeight: '700', color: colors.accent },
		card: {
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 20,
			padding: 16,
			gap: 14,
		},
		cardTop: {
			flexDirection: 'row',
			justifyContent: 'space-between',
			alignItems: 'flex-start',
			gap: 10,
		},
		cardNameBlock: { flex: 1, minWidth: 0, gap: 4 },
		cardTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
		cardCode: { color: colors.subtle, fontSize: 12, fontFamily: 'monospace' },
		cardTopRight: { alignItems: 'flex-end', gap: 8 },
		historyButton: {
			minHeight: 34,
			paddingHorizontal: 10,
			borderRadius: 10,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			alignItems: 'center',
			justifyContent: 'center',
		},
		historyButtonText: { fontSize: 12, fontWeight: '700', color: colors.muted },
		helperHint: { fontSize: 12, lineHeight: 18, color: colors.muted },
		statusBadge: {
			borderWidth: 1,
			borderRadius: 999,
			paddingHorizontal: 10,
			paddingVertical: 4,
			alignSelf: 'flex-start',
		},
		statusBadgeText: { fontSize: 11, fontWeight: '700' },
		detailGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
		detailItem: { minWidth: '45%', flexGrow: 1, gap: 4 },
		detailLabel: {
			color: colors.subtle,
			fontSize: 11,
			fontWeight: '700',
			letterSpacing: 0.6,
			textTransform: 'uppercase',
		},
		detailValue: { color: colors.muted, fontSize: 14, lineHeight: 20 },
		mono: { fontFamily: 'monospace', fontSize: 12 },
	});
}
