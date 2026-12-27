import { useMutation } from '@tanstack/react-query';
import { establishMobileSession } from '../auth-session';
import { login } from '../services/auth.service';
import type { AuthEmployee, LoginInput } from '../types';

/**
 * Authenticates and persists the session as one mutation so the form stays
 * pending (and non-submittable) while secure storage is being written.
 */
export function useLogin() {
	return useMutation<AuthEmployee, Error, LoginInput>({
		mutationFn: async (input) => {
			const session = await login(input);
			await establishMobileSession(session);
			return session.employee;
		},
	});
}
