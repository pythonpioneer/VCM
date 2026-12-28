import {
	canDispatchCustody,
	canPickupVehicle,
	canReceiveCustody,
	findHeldVehicle,
	HANDOVER_TTL_SECONDS,
	VEHICLE_STATUS_LABELS,
} from '@vcm/shared/contracts';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { useVehicles } from '@/features/vehicles/hooks/use-vehicles';
import { getVehicleListErrorMessage } from '@/features/vehicles/services/vehicle.service';
import { useTheme } from '@/theme/theme-provider';
import { useCustodyStyles } from './custody-ui';

const HOW_IT_WORKS_STEPS = [
	'Dispatch scans the bike QR, picks a destination, and chooses a runner or a logistic service.',
	'A runner accepts the pickup by scanning the same bike QR, taking custody of the vehicle.',
	'At the destination the runner scans the location QR to request the final handover.',
	'Destination staff scan the bike QR to accept the vehicle and complete the transfer.',
] as const;

export function CustodyHub() {
	const styles = useCustodyStyles();
	const router = useRouter();
	const session = useAuthSession();
	const employee = session.employee;

	if (employee === null) {
		return null;
	}

	const canDispatch = canDispatchCustody(employee.role);
	const canReceive = canReceiveCustody(employee.role);
	const isRunner = canPickupVehicle(employee.role);

	return (
		<ScrollView style={styles.screen} contentContainerStyle={styles.content}>
			<View>
				<Text style={styles.eyebrow}>Custody</Text>
				<Text style={styles.pageTitle} accessibilityRole="header">
					Vehicle custody
				</Text>
				<Text style={styles.pageSubtitle}>
					Move vehicles between locations with QR-verified handovers. Every scan is
					checked by the server before custody changes.
				</Text>
			</View>

			{isRunner && <RunnerHeldVehicle employeeId={employee.id} />}

			{canDispatch && (
				<Pressable
					onPress={() => router.push('/custody/dispatch')}
					accessibilityRole="button"
					accessibilityLabel="Dispatch a vehicle"
					style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
				>
					<Text style={styles.actionCardTitle}>Dispatch a vehicle</Text>
					<Text style={styles.actionCardText}>
						Scan a vehicle, choose a destination, and send it with a runner or a
						logistic service.
					</Text>
				</Pressable>
			)}
			{canReceive && (
				<Pressable
					onPress={() => router.push('/custody/receive')}
					accessibilityRole="button"
					accessibilityLabel="Receive a vehicle"
					style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
				>
					<Text style={styles.actionCardTitle}>Receive a vehicle</Text>
					<Text style={styles.actionCardText}>
						Scan the bike QR when it arrives at your location to accept custody.
					</Text>
				</Pressable>
			)}
			{isRunner && (
				<>
					<Pressable
						onPress={() => router.push('/custody/pickup')}
						accessibilityRole="button"
						accessibilityLabel="Accept a pickup"
						style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
					>
						<Text style={styles.actionCardTitle}>Accept a pickup</Text>
						<Text style={styles.actionCardText}>
							Scan the bike QR to confirm you are taking custody of the vehicle.
						</Text>
					</Pressable>
					<Pressable
						onPress={() => router.push('/custody/dropoff')}
						accessibilityRole="button"
						accessibilityLabel="Request a dropoff"
						style={({ pressed }) => [styles.actionCard, pressed && styles.pressed]}
					>
						<Text style={styles.actionCardTitle}>Request a dropoff</Text>
						<Text style={styles.actionCardText}>
							Scan the destination location QR once you arrive with the vehicle.
						</Text>
					</Pressable>
				</>
			)}

			<View style={styles.card}>
				<Text style={styles.sectionTitle}>How custody moves</Text>
				{HOW_IT_WORKS_STEPS.map((step, index) => (
					<Text key={step} style={styles.sectionText}>
						{index + 1}. {step}
					</Text>
				))}
				<Text style={styles.hintText}>
					Runner handovers expire after {HANDOVER_TTL_SECONDS / 60} minutes. Logistic
					service handovers have no expiry. Custody only changes when the assigned person
					scans the bike QR.
				</Text>
			</View>
		</ScrollView>
	);
}

function RunnerHeldVehicle({ employeeId }: { employeeId: string }) {
	const { colors } = useTheme();
	const styles = useCustodyStyles();
	const vehiclesQuery = useVehicles({});
	const heldVehicle = findHeldVehicle(vehiclesQuery.data?.vehicles ?? [], employeeId);

	if (vehiclesQuery.isLoading) {
		return (
			<View style={styles.card} accessibilityLabel="Checking the vehicle in your custody">
				<ActivityIndicator size="small" color={colors.accent} />
				<Text style={styles.sectionText} accessibilityRole="text">
					Checking the vehicle in your custody…
				</Text>
			</View>
		);
	}

	if (vehiclesQuery.isError && vehiclesQuery.data === undefined) {
		return (
			<View style={styles.errorBanner} accessibilityRole="alert">
				<Text style={styles.errorBannerText}>
					{getVehicleListErrorMessage(vehiclesQuery.error)}
				</Text>
				<Pressable
					onPress={() => {
						vehiclesQuery.refetch().catch(() => undefined);
					}}
					accessibilityRole="button"
					accessibilityLabel="Retry loading your held vehicle"
					hitSlop={8}
				>
					<Text style={styles.bannerAction}>Retry</Text>
				</Pressable>
			</View>
		);
	}

	if (heldVehicle === null) {
		return (
			<View style={styles.card}>
				<Text style={styles.sectionTitle}>No vehicle in your custody</Text>
				<Text style={styles.sectionText}>
					When a handover is dispatched to you, accept the pickup by scanning the bike QR
					to take custody.
				</Text>
			</View>
		);
	}

	const vehicleName = [heldVehicle.brand, heldVehicle.model, heldVehicle.variant]
		.filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
		.join(' ');

	return (
		<View style={styles.successCard}>
			<Text style={styles.eyebrow}>In your custody</Text>
			<Text style={styles.sectionTitle}>{vehicleName || heldVehicle.vehicleCode}</Text>
			<Text style={styles.successText}>
				{heldVehicle.vehicleCode} · {VEHICLE_STATUS_LABELS[heldVehicle.status]}
				{heldVehicle.registrationNumber ? ` · ${heldVehicle.registrationNumber}` : ''}
			</Text>
			<Text style={styles.successText}>
				Deliver it to the assigned destination, then request a dropoff there.
			</Text>
		</View>
	);
}
