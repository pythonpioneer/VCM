import { useRouter } from 'expo-router';
import { LoginScreen } from '@/features/auth/components/login-screen';

export default function LoginRoute() {
	const router = useRouter();

	return <LoginScreen onSuccess={() => router.replace('/home')} />;
}
