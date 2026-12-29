import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { VehicleFilters } from '@vcm/shared/contracts';
import {
	getVehicleHistoryById,
	getVehicleHistoryByRegistration,
	listVehicles,
	vehicleKeys,
} from '../services/vehicle.service.ts';

export function useVehicles(filters: VehicleFilters) {
	return useQuery({
		queryKey: vehicleKeys.list(filters),
		queryFn: ({ signal }) => listVehicles(filters, signal),
		placeholderData: keepPreviousData,
	});
}

export function useVehicleHistoryById(vehicleId: string | undefined) {
	return useQuery({
		queryKey: vehicleKeys.historyById(vehicleId ?? ''),
		queryFn: ({ signal }) => getVehicleHistoryById(vehicleId as string, signal),
		enabled: typeof vehicleId === 'string' && vehicleId.length > 0,
		staleTime: 30_000,
	});
}

export function useVehicleHistoryByRegistration(registrationNumber: string | undefined) {
	const normalized = registrationNumber?.trim().toUpperCase() ?? '';
	return useQuery({
		queryKey: vehicleKeys.historyByRegistration(normalized),
		queryFn: ({ signal }) => getVehicleHistoryByRegistration(normalized, signal),
		enabled: normalized.length > 0,
		staleTime: 30_000,
	});
}

