import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateVehicleRequest, VehicleListItem } from '@vcm/shared/contracts';
import { createVehicle, vehicleKeys } from '../services/vehicle.service.ts';

export function useCreateVehicle() {
	const queryClient = useQueryClient();

	return useMutation<VehicleListItem, Error, CreateVehicleRequest>({
		mutationFn: createVehicle,
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
		},
	});
}
