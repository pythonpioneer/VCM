import { useQuery } from '@tanstack/react-query';
import {
	getEmployeeQrCode,
	getLocationQrCode,
	getVehicleQrCode,
	type QrEntityKind,
	qrKeys,
} from '../services/qr.service.ts';

const QR_STALE_TIME_MS = 10 * 60_000;

export type QrTarget =
	| { kind: 'vehicle'; registrationNumber: string }
	| { kind: 'employee'; employeeId: string }
	| { kind: 'location'; locationId: string };

function getQueryKey(target: QrTarget | null) {
	if (target === null) {
		return ['qr', 'none'] as const;
	}
	switch (target.kind) {
		case 'vehicle':
			return qrKeys.vehicle(target.registrationNumber);
		case 'employee':
			return qrKeys.employee(target.employeeId);
		case 'location':
			return qrKeys.location(target.locationId);
	}
}

/** Loads an entity QR payload. Payloads are immutable UUIDs, so cache is safe. */
export function useQrCode(target: QrTarget | null) {
	return useQuery({
		queryKey: getQueryKey(target),
		queryFn: ({ signal }) => {
			if (target === null) {
				throw new Error('QR target is required');
			}
			switch (target.kind) {
				case 'vehicle':
					return getVehicleQrCode(target.registrationNumber, signal);
				case 'employee':
					return getEmployeeQrCode(target.employeeId, signal);
				case 'location':
					return getLocationQrCode(target.locationId, signal);
			}
		},
		enabled: target !== null,
		staleTime: QR_STALE_TIME_MS,
	});
}

export function getQrTargetKind(target: QrTarget): QrEntityKind {
	return target.kind;
}
