import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateEmployeeRequest, Employee } from '@vcm/shared/contracts';
import { createEmployee, employeeKeys } from '../services/employee.service.ts';

export function useCreateEmployee() {
	const queryClient = useQueryClient();

	return useMutation<Employee, Error, CreateEmployeeRequest>({
		mutationFn: createEmployee,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: employeeKeys.all });
		},
	});
}
