import { useQuery } from '@tanstack/react-query';
import { listLocations, locationKeys } from '../services/location.service.ts';

const LOCATIONS_STALE_TIME_MS = 5 * 60_000;

export function useLocations() {
	return useQuery({
		queryKey: locationKeys.all,
		queryFn: ({ signal }) => listLocations(signal),
		staleTime: LOCATIONS_STALE_TIME_MS,
	});
}
