import {
	HANDOVER_MEDIUM_LABELS,
	HANDOVER_STATUS_LABELS,
	type HistoryEmployeeSummary,
	type HistoryLocationSummary,
	normalizeRegistrationNumber,
	REGISTRATION_NUMBER_VALIDATION_MESSAGE,
	VEHICLE_STATUS_LABELS,
	type VehicleHistoryResponse,
} from '@vcm/shared/contracts';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { useTheme } from '@/theme/theme-provider';
import { useVehicleHistoryById, useVehicleHistoryByRegistration } from '../hooks/use-vehicles';
import { getVehicleHistoryErrorMessage } from '../services/vehicle.service';

type Styles = ReturnType<typeof makeStyles>;

function formatDateTime(value: string | null): string {
	if (value === null || value.trim().length === 0) return '—';
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}
function formatEmployee(value: HistoryEmployeeSummary | null): string {
	return value ? `${value.name} (${value.employeeCode})` : '—';
}
function formatLocation(value: HistoryLocationSummary | null): string {
	return value ? `${value.name} (${value.code})` : '—';
}
function formatParty(
	type: 'LOCATION' | 'EMPLOYEE',
	location: HistoryLocationSummary | null,
	employee: HistoryEmployeeSummary | null,
): string {
	return type === 'LOCATION' ? formatLocation(location) : formatEmployee(employee);
}

function statusTone(
	status: string,
	colors: ReturnType<typeof useTheme>['colors'],
): { bg: string; text: string; border: string } {
	switch (status) {
		case 'ACCEPTED':
			return {
				bg: 'rgba(16,185,129,0.12)',
				text: colors.successText,
				border: colors.successBorder,
			};
		case 'PENDING':
			return {
				bg: 'rgba(245,158,11,0.12)',
				text: '#b45309',
				border: 'rgba(245,158,11,0.25)',
			};
		case 'REJECTED':
		case 'CANCELLED':
		case 'EXPIRED':
			return {
				bg: colors.errorBackground,
				text: colors.errorText,
				border: colors.errorBorder,
			};
		default:
			return { bg: colors.surfaceSoft, text: colors.muted, border: colors.border };
	}
}

function Badge({
	label,
	tone,
	styles,
}: {
	label: string;
	tone: { bg: string; text: string; border: string };
	styles: Styles;
}) {
	return (
		<View style={[styles.badge, { backgroundColor: tone.bg, borderColor: tone.border }]}>
			<Text style={[styles.badgeText, { color: tone.text }]}>{label}</Text>
		</View>
	);
}

function Meta({ label, value, styles }: { label: string; value: string; styles: Styles }) {
	return (
		<View style={styles.metaItem}>
			<Text style={styles.metaLabel}>{label}</Text>
			<Text style={styles.metaValue}>{value}</Text>
		</View>
	);
}

function EmptyState({ message, styles }: { message: string; styles: Styles }) {
	return (
		<View style={styles.emptyCard}>
			<Text style={styles.emptyText}>{message}</Text>
		</View>
	);
}

function HistoryContent({
	history,
	styles,
	colors,
}: {
	history: VehicleHistoryResponse;
	styles: Styles;
	colors: ReturnType<typeof useTheme>['colors'];
}) {
	return (
		<View style={styles.sectionGap}>
			<View style={styles.summaryCard}>
				<View style={styles.summaryTop}>
					<View style={styles.titleBlock}>
						<Text style={styles.eyebrow}>Vehicle</Text>
						<Text style={styles.summaryTitle}>{history.vehicle.vehicleCode}</Text>
						<Text style={styles.summaryMeta}>
							Registration: {history.vehicle.registrationNumber ?? '—'}
						</Text>
					</View>
					<Badge
						label={VEHICLE_STATUS_LABELS[history.vehicle.status]}
						tone={{
							bg: 'rgba(14,165,233,0.12)',
							text: colors.accent,
							border: 'rgba(14,165,233,0.25)',
						}}
						styles={styles}
					/>
				</View>
			</View>

			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Movements</Text>
				<Text style={styles.sectionSubtitle}>Accepted custody moves, newest first.</Text>
				{history.movements.length === 0 ? (
					<EmptyState message="No accepted movements recorded yet." styles={styles} />
				) : (
					history.movements.map((movement) => (
						<View key={movement.id} style={styles.card}>
							<View style={styles.badgeRow}>
								<Badge
									label="Accepted"
									tone={statusTone('ACCEPTED', colors)}
									styles={styles}
								/>
								<Badge
									label={HANDOVER_MEDIUM_LABELS[movement.medium]}
									tone={statusTone('default', colors)}
									styles={styles}
								/>
								<Text style={styles.timeText}>
									{formatDateTime(movement.movedAt)}
								</Text>
							</View>
							<View style={styles.metaGrid}>
								<Meta
									label="From"
									value={formatParty(
										movement.fromType,
										movement.fromLocation,
										movement.fromEmployee,
									)}
									styles={styles}
								/>
								<Meta
									label="To"
									value={formatParty(
										movement.toType,
										movement.toLocation,
										movement.toEmployee,
									)}
									styles={styles}
								/>
								<Meta
									label="Initiated by"
									value={formatEmployee(movement.initiatedBy)}
									styles={styles}
								/>
								<Meta
									label="Accepted by"
									value={formatEmployee(movement.acceptedBy)}
									styles={styles}
								/>
								{movement.logisticServiceVehicleNumber ? (
									<Meta
										label="Logistics vehicle"
										value={movement.logisticServiceVehicleNumber}
										styles={styles}
									/>
								) : null}
								{movement.remarks ? (
									<Meta
										label="Remarks"
										value={movement.remarks}
										styles={styles}
									/>
								) : null}
							</View>
						</View>
					))
				)}
			</View>

			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Status changes</Text>
				<Text style={styles.sectionSubtitle}>
					Lifecycle status updates recorded with custody changes.
				</Text>
				{history.statusHistory.length === 0 ? (
					<EmptyState message="No status changes recorded yet." styles={styles} />
				) : (
					history.statusHistory.map((entry) => (
						<View key={entry.id} style={styles.card}>
							<View style={styles.badgeRow}>
								<Badge
									label={VEHICLE_STATUS_LABELS[entry.fromStatus]}
									tone={statusTone('default', colors)}
									styles={styles}
								/>
								<Text style={styles.arrow}>→</Text>
								<Badge
									label={VEHICLE_STATUS_LABELS[entry.toStatus]}
									tone={{
										bg: 'rgba(14,165,233,0.12)',
										text: colors.accent,
										border: 'rgba(14,165,233,0.25)',
									}}
									styles={styles}
								/>
								<Text style={styles.timeText}>
									{formatDateTime(entry.changedAt)}
								</Text>
							</View>
							<View style={styles.metaGrid}>
								<Meta
									label="Changed by"
									value={formatEmployee(entry.changedBy)}
									styles={styles}
								/>
								<Meta label="Handover" value={entry.handoverId} styles={styles} />
							</View>
						</View>
					))
				)}
			</View>

			<View style={styles.section}>
				<Text style={styles.sectionTitle}>Handover attempts</Text>
				<Text style={styles.sectionSubtitle}>
					Full audit trail including pending, rejected, cancelled, and expired attempts.
				</Text>
				{history.handovers.length === 0 ? (
					<EmptyState message="No handover attempts recorded yet." styles={styles} />
				) : (
					history.handovers.map((handover) => (
						<View key={handover.id} style={styles.card}>
							<View style={styles.badgeRow}>
								<Badge
									label={HANDOVER_STATUS_LABELS[handover.status]}
									tone={statusTone(handover.status, colors)}
									styles={styles}
								/>
								<Badge
									label={HANDOVER_MEDIUM_LABELS[handover.medium]}
									tone={statusTone('default', colors)}
									styles={styles}
								/>
								<Text style={styles.timeText}>
									Created {formatDateTime(handover.createdAt)}
								</Text>
							</View>
							<View style={styles.metaGrid}>
								<Meta
									label="From"
									value={formatParty(
										handover.fromType,
										handover.fromLocation,
										handover.fromEmployee,
									)}
									styles={styles}
								/>
								<Meta
									label="To"
									value={formatParty(
										handover.toType,
										handover.toLocation,
										handover.toEmployee,
									)}
									styles={styles}
								/>
								<Meta
									label="Target location"
									value={formatLocation(handover.targetLocation)}
									styles={styles}
								/>
								<Meta
									label="Initiated by"
									value={formatEmployee(handover.initiatedBy)}
									styles={styles}
								/>
								<Meta
									label="Responded by"
									value={formatEmployee(handover.respondedBy)}
									styles={styles}
								/>
								<Meta
									label="Responded at"
									value={formatDateTime(handover.respondedAt)}
									styles={styles}
								/>
								<Meta
									label="Expires at"
									value={formatDateTime(handover.expiresAt)}
									styles={styles}
								/>
								{handover.logisticServiceVehicleNumber ? (
									<Meta
										label="Logistics vehicle"
										value={handover.logisticServiceVehicleNumber}
										styles={styles}
									/>
								) : null}
								{handover.remarks ? (
									<Meta
										label="Remarks"
										value={handover.remarks}
										styles={styles}
									/>
								) : null}
							</View>
						</View>
					))
				)}
			</View>
		</View>
	);
}

function getErrorState(error: unknown): { title: string; message: string; action?: 'sign-in' } {
	const message = getVehicleHistoryErrorMessage(error);
	if (message.includes('sign in again'))
		return { title: 'Session expired', message, action: 'sign-in' };
	if (message.includes('permission')) return { title: 'Access denied', message };
	if (message.includes('not found')) return { title: 'Vehicle not found', message };
	return { title: 'Custody history unavailable', message };
}

export function VehicleHistoryScreen() {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const router = useRouter();
	const params = useLocalSearchParams<{ id?: string; registrationNumber?: string }>();
	const vehicleId =
		typeof params.id === 'string' && params.id.trim() ? params.id.trim() : undefined;
	const registrationNumber =
		typeof params.registrationNumber === 'string' && params.registrationNumber.trim()
			? params.registrationNumber.trim()
			: undefined;
	const [registrationInput, setRegistrationInput] = useState(registrationNumber ?? '');
	const normalizedInput = normalizeRegistrationNumber(registrationInput);
	const showRegistrationError = registrationInput.trim().length > 0 && normalizedInput === null;
	const activeMode = vehicleId ? 'id' : registrationNumber ? 'registration' : undefined;
	const idQuery = useVehicleHistoryById(activeMode === 'id' ? vehicleId : undefined);
	const regQuery = useVehicleHistoryByRegistration(
		activeMode === 'registration' ? registrationNumber : undefined,
	);
	const activeQuery =
		activeMode === 'id' ? idQuery : activeMode === 'registration' ? regQuery : undefined;
	const errorState = useMemo(
		() => (activeQuery?.error ? getErrorState(activeQuery.error) : null),
		[activeQuery?.error],
	);

	return (
		<ScrollView
			style={styles.list}
			contentContainerStyle={styles.content}
			keyboardShouldPersistTaps="handled"
		>
			<View style={styles.header}>
				<Text style={styles.eyebrow}>Vehicles</Text>
				<Text style={styles.pageTitle} accessibilityRole="header">
					Custody history
				</Text>
				<Text style={styles.pageSubtitle}>
					Review movements, status changes, and all handover attempts for a vehicle.
				</Text>
			</View>

			<View style={styles.filterCard}>
				<Text style={styles.filterLabel}>Find by registration number</Text>
				<TextInput
					style={styles.input}
					value={registrationInput}
					onChangeText={setRegistrationInput}
					placeholder="Enter registration number"
					placeholderTextColor={colors.placeholder}
					autoCapitalize="characters"
					autoCorrect={false}
				/>
				{showRegistrationError && (
					<Text
						style={[styles.helperText, { color: colors.errorText }]}
						accessibilityRole="alert"
					>
						{REGISTRATION_NUMBER_VALIDATION_MESSAGE}.
					</Text>
				)}
				<View style={styles.actionRow}>
					<Pressable
						onPress={() => {
							if (normalizedInput === null) return;
							router.replace({
								pathname: '/(app)/vehicles/history',
								params: { registrationNumber: normalizedInput },
							});
						}}
						disabled={normalizedInput === null}
						accessibilityRole="button"
						accessibilityState={{ disabled: normalizedInput === null }}
						style={({ pressed }) => [
							styles.primaryButton,
							normalizedInput === null && styles.buttonDisabled,
							pressed && styles.pressed,
						]}
					>
						<Text style={styles.primaryButtonText}>Load history</Text>
					</Pressable>
					<Pressable
						onPress={() => router.back()}
						accessibilityRole="button"
						style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
					>
						<Text style={styles.secondaryButtonText}>Back</Text>
					</Pressable>
				</View>
				{activeMode === 'id' ? (
					<Text style={styles.helperText}>
						Showing history for a selected vehicle. Enter a registration number to look
						up another vehicle.
					</Text>
				) : null}
			</View>

			{!activeMode && (
				<View style={styles.stateCard}>
					<Text style={styles.stateTitle}>Select a vehicle</Text>
					<Text style={styles.stateText}>
						Open history from the vehicles list or enter a registration number above.
					</Text>
				</View>
			)}

			{activeQuery?.isLoading && (
				<View style={styles.stateCard}>
					<ActivityIndicator color={colors.accent} />
					<Text style={styles.stateText}>Loading custody history…</Text>
				</View>
			)}

			{activeQuery?.isError && errorState && (
				<View style={styles.stateCard}>
					<Text style={styles.stateTitle}>{errorState.title}</Text>
					<Text style={styles.stateText} accessibilityRole="alert">
						{errorState.message}
					</Text>
					{errorState.action === 'sign-in' ? (
						<Pressable
							onPress={() => router.replace('/login')}
							accessibilityRole="button"
							style={({ pressed }) => [
								styles.primaryButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.primaryButtonText}>Sign in</Text>
						</Pressable>
					) : (
						<Pressable
							onPress={() => {
								activeQuery.refetch().catch(() => undefined);
							}}
							accessibilityRole="button"
							style={({ pressed }) => [
								styles.primaryButton,
								pressed && styles.pressed,
							]}
						>
							<Text style={styles.primaryButtonText}>Try again</Text>
						</Pressable>
					)}
				</View>
			)}

			{activeQuery?.data && (
				<HistoryContent history={activeQuery.data} styles={styles} colors={colors} />
			)}
		</ScrollView>
	);
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
	return StyleSheet.create({
		list: { flex: 1, backgroundColor: colors.background },
		content: { padding: 16, gap: 14, paddingBottom: 28 },
		header: { gap: 6 },
		eyebrow: {
			fontSize: 11,
			fontWeight: '800',
			letterSpacing: 2,
			color: '#0369a1',
			textTransform: 'uppercase',
		},
		pageTitle: { fontSize: 30, fontWeight: '800', color: colors.text },
		pageSubtitle: { fontSize: 14, lineHeight: 21, color: colors.muted },
		filterCard: {
			gap: 10,
			padding: 14,
			borderRadius: 18,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		filterLabel: { fontSize: 13, fontWeight: '600', color: colors.muted },
		input: {
			minHeight: 46,
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surfaceSoft,
			paddingHorizontal: 14,
			color: colors.text,
			fontSize: 15,
		},
		actionRow: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
		primaryButton: {
			minHeight: 44,
			paddingHorizontal: 16,
			borderRadius: 12,
			backgroundColor: colors.accent,
			alignItems: 'center',
			justifyContent: 'center',
		},
		primaryButtonText: { color: colors.accentText, fontSize: 14, fontWeight: '700' },
		secondaryButton: {
			minHeight: 44,
			paddingHorizontal: 16,
			borderRadius: 12,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			alignItems: 'center',
			justifyContent: 'center',
		},
		secondaryButtonText: { color: colors.muted, fontSize: 14, fontWeight: '700' },
		buttonDisabled: { opacity: 0.5 },
		pressed: { opacity: 0.85 },
		helperText: { fontSize: 12, lineHeight: 18, color: colors.muted },
		stateCard: {
			minHeight: 140,
			alignItems: 'center',
			justifyContent: 'center',
			gap: 10,
			padding: 20,
			borderRadius: 18,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		stateTitle: { fontSize: 17, fontWeight: '700', color: colors.text, textAlign: 'center' },
		stateText: { fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center' },
		sectionGap: { gap: 14 },
		summaryCard: {
			padding: 16,
			borderRadius: 18,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
		},
		summaryTop: {
			flexDirection: 'row',
			justifyContent: 'space-between',
			gap: 12,
			alignItems: 'flex-start',
			flexWrap: 'wrap',
		},
		titleBlock: { gap: 4, flex: 1 },
		summaryTitle: { fontSize: 22, fontWeight: '800', color: colors.text },
		summaryMeta: { fontSize: 14, color: colors.muted },
		section: { gap: 10 },
		sectionTitle: { fontSize: 18, fontWeight: '700', color: colors.text },
		sectionSubtitle: { fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: -4 },
		card: {
			padding: 14,
			borderRadius: 16,
			borderWidth: 1,
			borderColor: colors.border,
			backgroundColor: colors.surface,
			gap: 10,
		},
		badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
		badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 1 },
		badgeText: { fontSize: 11, fontWeight: '700' },
		timeText: { fontSize: 12, color: colors.muted },
		arrow: { color: colors.muted, fontSize: 14, fontWeight: '700' },
		metaGrid: { gap: 10 },
		metaItem: { gap: 3 },
		metaLabel: {
			fontSize: 11,
			fontWeight: '700',
			color: colors.muted,
			textTransform: 'uppercase',
			letterSpacing: 0.5,
		},
		metaValue: { fontSize: 14, lineHeight: 20, color: colors.text },
		emptyCard: {
			padding: 16,
			borderRadius: 14,
			borderWidth: 1,
			borderStyle: 'dashed',
			borderColor: colors.border,
			backgroundColor: colors.surfaceSoft,
		},
		emptyText: { fontSize: 14, color: colors.muted },
	});
}
