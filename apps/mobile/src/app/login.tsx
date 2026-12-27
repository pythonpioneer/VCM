import { getLandingRoute } from '@vcm/shared/contracts';
import { Redirect, useRouter } from 'expo-router';
import { retryMobileSessionBootstrap } from '@/features/auth/auth-session';
import {
	SessionLoadingScreen,
	SessionRestoreErrorScreen,
} from '@/features/auth/components/auth-gates';
import { LoginScreen } from '@/features/auth/components/login-screen';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session';

export default function LoginRoute() {
	const router = useRouter();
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
	if (session.status === 'authenticated' && session.employee !== null) {
		return <Redirect href={getLandingRoute(session.employee.role)} />;
	}

	return (
		<LoginScreen
			notice={session.notice}
			onSuccess={(employee) => {
				router.replace(getLandingRoute(employee.role));
			}}
		/>
	);
}
