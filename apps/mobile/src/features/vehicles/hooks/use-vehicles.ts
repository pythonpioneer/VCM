import { useQuery } from '@tanstack/react-query';
import { listVehicles, vehicleKeys } from '../services/vehicle.service';

export function useVehicles() {
	return useQuery({
		queryKey: vehicleKeys.list(),
		queryFn: ({ signal }) => listVehicles(signal),
	});
}
