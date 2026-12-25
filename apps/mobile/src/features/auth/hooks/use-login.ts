import { useMutation } from '@tanstack/react-query';
import { login } from '../services/auth.service';
import { saveSessionTokens } from '../services/auth-storage';
import type { LoginInput } from '../types';

export function useLogin() {
	return useMutation({
		mutationFn: async (input: LoginInput) => {
			const session = await login(input);
			await saveSessionTokens(session);
			return session;
		},
	});
}
