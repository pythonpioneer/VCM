import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { VehicleFilters } from '@vcm/shared/contracts';
import { listVehicles, vehicleKeys } from '../services/vehicle.service.ts';

export function useVehicles(filters: VehicleFilters) {
	return useQuery({
		queryKey: vehicleKeys.list(filters),
		queryFn: ({ signal }) => listVehicles(filters, signal),
		placeholderData: keepPreviousData,
	});
}
