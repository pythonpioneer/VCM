import { canViewEmployees, canViewVehicles } from '@vcm/shared/contracts';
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
	if (pathname.startsWith('/employees') && !canViewEmployees(session.employee.role)) {
		return <Redirect href="/profile" />;
	}

	if (pathname.startsWith('/vehicles') && !canViewVehicles(session.employee.role)) {
		return <Redirect href="/profile" />;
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
