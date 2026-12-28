import { canGenerateQrCodes, type LocationListItem } from '@vcm/shared/contracts';
import { useState } from 'react';
import {
	ActivityIndicator,
	FlatList,
	Pressable,
	RefreshControl,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { QrCodeModal } from '@/features/qr/components/qr-code-modal';
import { useTheme } from '@/theme/theme-provider';
import { useLocations } from '../hooks/use-locations';
import { getLocationsErrorMessage } from '../services/location.service';

type Styles = ReturnType<typeof makeStyles>;

function formatLocationType(type: LocationListItem['type']): string {
	return type
		.toLowerCase()
		.split('_')
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join(' ');
}

export function LocationList() {
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const session = useAuthSession();
	const locationsQuery = useLocations();
	const [qrLocation, setQrLocation] = useState<LocationListItem | undefined>(undefined);
	const employee = session.employee;
	const canGenerateQr = employee !== null && canGenerateQrCodes(employee.role);
	const locations = locationsQuery.data?.locations ?? [];
	const total = locationsQuery.data?.total ?? 0;

	return (
		<View style={styles.screen}>
			<FlatList
				data={locationsQuery.isLoading ? [] : locations}
				keyExtractor={(item) => item.id}
				contentContainerStyle={styles.content}
				refreshControl={
					<RefreshControl
						refreshing={locationsQuery.isRefetching}
						onRefresh={() => {
							locationsQuery.refetch().catch(() => undefined);
						}}
						tintColor={colors.accent}
						colors={[colors.accent]}
					/>
				}
				ListHeaderComponent={
					<View style={styles.header}>
						<Text style={styles.eyebrow}>NETWORK</Text>
						<Text style={styles.title}>Locations</Text>
						<Text style={styles.subtitle}>
							Operational locations used for vehicle custody and movement.
							{canGenerateQr ? ' Tap a location to generate its QR code.' : ''}
						</Text>
						<Text style={styles.count} accessibilityLiveRegion="polite">
							{locationsQuery.isLoading
								? 'Loading locations…'
								: `${total} ${total === 1 ? 'location' : 'locations'}`}
							{locationsQuery.isFetching && !locationsQuery.isLoading
								? ' · Updating…'
								: ''}
						</Text>
						{locationsQuery.isError && locationsQuery.data !== undefined && (
							<View style={styles.errorBanner}>
								<Text style={styles.errorText}>
									{getLocationsErrorMessage(locationsQuery.error)}
								</Text>
							</View>
						)}
					</View>
				}
				ListEmptyComponent={
					locationsQuery.isLoading ? (
						<View style={styles.stateCard}>
							<ActivityIndicator color={colors.accent} />
							<Text style={styles.stateText}>Loading locations…</Text>
						</View>
					) : locationsQuery.isError ? (
						<View style={styles.stateCard}>
							<Text style={styles.stateTitle}>Locations could not be loaded</Text>
							<Text style={styles.stateText} accessibilityRole="alert">
								{getLocationsErrorMessage(locationsQuery.error)}
							</Text>
							<Pressable
								onPress={() => {
									locationsQuery.refetch().catch(() => undefined);
								}}
								accessibilityRole="button"
								accessibilityLabel="Try loading locations again"
								style={({ pressed }) => [
									styles.primaryButton,
									pressed && styles.pressed,
								]}
							>
								<Text style={styles.primaryButtonText}>Try again</Text>
							</Pressable>
						</View>
					) : (
						<View style={styles.stateCard}>
							<Text style={styles.stateTitle}>No locations found</Text>
							<Text style={styles.stateText}>
								Locations configured for the system will appear here.
							</Text>
						</View>
					)
				}
				renderItem={({ item }) => (
					<LocationCard
						location={item}
						styles={styles}
						canGenerateQr={canGenerateQr}
						onOpenQr={setQrLocation}
					/>
				)}
			/>
			{qrLocation !== undefined && (
				<QrCodeModal
					target={{ kind: 'location', locationId: qrLocation.id }}
					title={qrLocation.name}
					subtitle="Print or place this code at the location so employees can scan it during custody transfers."
					details={[
						{ label: 'Name', value: qrLocation.name },
						{ label: 'Code', value: qrLocation.code, mono: true },
						{ label: 'Type', value: formatLocationType(qrLocation.type) },
					]}
					onClose={() => setQrLocation(undefined)}
				/>
			)}
		</View>
	);
}

function LocationCard({
	location,
	styles,
	canGenerateQr,
	onOpenQr,
}: {
	location: LocationListItem;
	styles: Styles;
	canGenerateQr: boolean;
	onOpenQr: (location: LocationListItem) => void;
}) {
	const content = (
		<>
			<View style={styles.cardTop}>
				<View style={styles.cardNameBlock}>
					<Text style={styles.cardTitle}>{location.name}</Text>
					<Text style={styles.cardCode}>{location.code}</Text>
				</View>
				<View
					style={[
						styles.badge,
						location.isActive ? styles.badgeActive : styles.badgeInactive,
					]}
				>
					<Text
						style={[
							styles.badgeText,
							location.isActive ? styles.badgeTextActive : styles.badgeTextInactive,
						]}
					>
						{location.isActive ? 'Active' : 'Inactive'}
					</Text>
				</View>
			</View>
			<Text style={styles.meta}>{formatLocationType(location.type)}</Text>
			{canGenerateQr && <Text style={styles.qrHint}>Tap to generate QR code</Text>}
		</>
	);
	if (canGenerateQr) {
		return (
			<Pressable
				onPress={() => onOpenQr(location)}
				accessibilityRole="button"
				accessibilityLabel={`Generate QR code for ${location.name}`}
				style={({ pressed }) => [styles.card, pressed && styles.pressed]}
			>
				{content}
			</Pressable>
		);
	}
	return <View style={styles.card}>{content}</View>;
}

function makeStyles(colors: {
	background: string;
	surface: string;
	surfaceSoft: string;
	border: string;
	text: string;
	muted: string;
	accent: string;
	accentText: string;
	errorBackground: string;
	errorBorder: string;
	errorText: string;
	successBackground: string;
	successBorder: string;
	successText: string;
}) {
	return StyleSheet.create({
		screen: { flex: 1, backgroundColor: colors.background },
		content: { padding: 16, gap: 12, paddingBottom: 28 },
		header: { gap: 6, marginBottom: 6 },
		eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 2, color: '#0369a1' },
		title: { fontSize: 30, fontWeight: '800', color: colors.text },
		subtitle: { fontSize: 14, lineHeight: 21, color: colors.muted },
		count: { marginTop: 6, fontSize: 13, color: colors.muted },
		card: {
			backgroundColor: colors.surface,
			borderWidth: 1,
			borderColor: colors.border,
			borderRadius: 20,
			padding: 16,
			gap: 8,
		},
		cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
		cardNameBlock: { flex: 1, minWidth: 0, gap: 2 },
		cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
		cardCode: { fontSize: 12, fontFamily: 'Courier', color: colors.muted },
		meta: { fontSize: 14, color: colors.muted },
		qrHint: { marginTop: 4, fontSize: 13, fontWeight: '700', color: colors.accent },
		badge: {
			borderRadius: 999,
			borderWidth: 1,
			paddingHorizontal: 9,
			paddingVertical: 4,
			alignSelf: 'flex-start',
		},
		badgeActive: {
			backgroundColor: colors.successBackground,
			borderColor: colors.successBorder,
		},
		badgeInactive: { backgroundColor: colors.surfaceSoft, borderColor: colors.border },
		badgeText: { fontSize: 11, fontWeight: '700' },
		badgeTextActive: { color: colors.successText },
		badgeTextInactive: { color: colors.muted },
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
		errorBanner: {
			marginTop: 8,
			backgroundColor: colors.errorBackground,
			borderWidth: 1,
			borderColor: colors.errorBorder,
			borderRadius: 12,
			paddingHorizontal: 12,
			paddingVertical: 10,
		},
		errorText: { color: colors.errorText, fontSize: 13, lineHeight: 18 },
		pressed: { opacity: 0.82 },
	});
}
