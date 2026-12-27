import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { EmployeeFilters } from '@vcm/shared/contracts';
import { employeeKeys, listEmployees } from '../services/employee.service.ts';

export function useEmployees(filters: EmployeeFilters) {
	return useQuery({
		queryKey: employeeKeys.list(filters),
		queryFn: ({ signal }) => listEmployees(filters, signal),
		placeholderData: keepPreviousData,
	});
}
