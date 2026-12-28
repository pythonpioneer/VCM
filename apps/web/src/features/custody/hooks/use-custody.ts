import { useMutation, useQueryClient } from '@tanstack/react-query';
import type {
	AcceptHandoverRequest,
	CreateHandoverRequest,
	DropoffHandoverRequest,
	Handover,
} from '@vcm/shared/contracts';
import { vehicleKeys } from '@/features/vehicles/services/vehicle.service.ts';
import {
	acceptHandover,
	createHandover,
	dropoffHandover,
	shouldRefreshVehiclesAfterCustodyError,
} from '../services/custody.service.ts';

function useCustodyMutation<TBody>(mutationFn: (body: TBody) => Promise<Handover>) {
	const queryClient = useQueryClient();

	return useMutation<Handover, Error, TBody>({
		mutationFn,
		// Custody changes and uncertain outcomes can both alter vehicle state,
		// so refresh scoped vehicle lists after success and after the errors
		// where the server state may have moved.
		onSuccess: async () => {
			await queryClient.invalidateQueries({ queryKey: vehicleKeys.all });
		},
		onError: (error) => {
			if (shouldRefreshVehiclesAfterCustodyError(error)) {
				queryClient.invalidateQueries({ queryKey: vehicleKeys.all }).catch(() => undefined);
			}
		},
	});
}

export function useCreateHandover() {
	return useCustodyMutation<CreateHandoverRequest>(createHandover);
}

export function useAcceptHandover() {
	return useCustodyMutation<AcceptHandoverRequest>(acceptHandover);
}

export function useDropoffHandover() {
	return useCustodyMutation<DropoffHandoverRequest>(dropoffHandover);
}
