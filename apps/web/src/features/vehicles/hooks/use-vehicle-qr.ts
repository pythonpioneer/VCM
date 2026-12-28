import { useQuery } from '@tanstack/react-query';
import { getVehicleQrCode, vehicleKeys } from '../services/vehicle.service.ts';

const VEHICLE_QR_STALE_TIME_MS = 10 * 60_000;

/**
 * Loads the QR payload for one vehicle. The payload is the immutable vehicle
 * ID, so it can stay cached while the dialog is reopened.
 */
export function useVehicleQrCode(vehicleId: string | null) {
	return useQuery({
		queryKey: vehicleKeys.qr(vehicleId ?? ''),
		queryFn: ({ signal }) => getVehicleQrCode(vehicleId ?? '', signal),
		enabled: vehicleId !== null,
		staleTime: VEHICLE_QR_STALE_TIME_MS,
	});
}
