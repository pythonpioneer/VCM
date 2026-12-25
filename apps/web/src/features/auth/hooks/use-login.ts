import { useMutation } from '@tanstack/react-query';
import { login } from '../auth.service.ts';

export function useLogin() {
	return useMutation({
		mutationFn: login,
	});
}
