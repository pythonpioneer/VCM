import {
	canAccessCustody,
	canDispatchCustody,
	canDropoffVehicle,
	canPickupVehicle,
	canReadVehicleHistory,
	canReceiveCustody,
	canViewEmployees,
	canViewVehicles,
	getLandingRoute,
} from '@vcm/shared/contracts';
import { Redirect, Stack, usePathname } from 'expo-router';
import { AppShell } from '@/components/app-shell';
import { retryMobileSessionBootstrap } from '@/features/auth/auth-session';
import {
	SessionLoadingScreen,
	SessionRestoreErrorScreen,
} from '@/features/auth/components/auth-gates';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';
import { useTheme } from '@/theme/theme-provider';

export default function AppLayout() {
	const pathname = usePathname();
	const session = useAuthSession();
	const { colors } = useTheme();

	if (session.status === 'loading') {
		return <SessionLoadingScreen />;
	}
	if (session.status === 'error') {
		return (
			<SessionRestoreErrorScreen
				message={session.error ?? 'Unable to restore your session right now.'}
				onRetry={() => {
					retryMobileSessionBootstrap().catch(() => undefined);
				}}
			/>
		);
	}
	if (session.status !== 'authenticated' || session.employee === null) {
		return <Redirect href="/login" />;
	}
	const role = session.employee.role;
	const landingRoute = getLandingRoute(role);

	if (pathname.startsWith('/employees') && !canViewEmployees(role)) {
		return <Redirect href={landingRoute} />;
	}

	if (pathname.startsWith('/vehicles/history') && !canReadVehicleHistory(role)) {
		return <Redirect href={landingRoute} />;
	}
	if (pathname.startsWith('/vehicles') && !canViewVehicles(role)) {
		return <Redirect href={landingRoute} />;
	}

	if (pathname.startsWith('/custody')) {
		if (!canAccessCustody(role)) {
			return <Redirect href={landingRoute} />;
		}
		if (pathname.startsWith('/custody/dispatch') && !canDispatchCustody(role)) {
			return <Redirect href={landingRoute} />;
		}
		if (pathname.startsWith('/custody/receive') && !canReceiveCustody(role)) {
			return <Redirect href={landingRoute} />;
		}
		if (pathname.startsWith('/custody/pickup') && !canPickupVehicle(role)) {
			return <Redirect href={landingRoute} />;
		}
		if (pathname.startsWith('/custody/dropoff') && !canDropoffVehicle(role)) {
			return <Redirect href={landingRoute} />;
		}
	}

	return (
		<AppShell>
			<Stack
				screenOptions={{
					headerShown: false,
					animation: 'none',
					contentStyle: { backgroundColor: colors.background },
				}}
			/>
		</AppShell>
	);
}
