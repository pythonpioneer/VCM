import { getLandingRoute } from '@vcm/shared/contracts';
import { Redirect } from 'expo-router';
import { retryMobileSessionBootstrap } from '@/features/auth/auth-session';
import {
	SessionLoadingScreen,
	SessionRestoreErrorScreen,
} from '@/features/auth/components/auth-gates';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';

export default function IndexRoute() {
	const session = useAuthSession();

	if (session.status === 'loading') {
		return <SessionLoadingScreen label="Checking your session…" />;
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
	return <Redirect href={getLandingRoute(session.employee.role)} />;
}
