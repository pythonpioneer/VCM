import { useQuery } from '@tanstack/react-query';
import { getCurrentEmployee } from '@/features/employees/services/employee.service.ts';

export const profileKeys = {
	current: ['profile', 'me'] as const,
};

export function useCurrentEmployee() {
	return useQuery({
		queryKey: profileKeys.current,
		queryFn: ({ signal }) => getCurrentEmployee(signal),
	});
}
