import {
	buildAcceptHandoverRequest,
	HANDOVER_MEDIUM_LABELS,
	HANDOVER_TTL_SECONDS,
	type Handover,
	normalizeScannedId,
} from '@vcm/shared/contracts';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useLocations } from '@/features/locations/hooks/use-locations.ts';
import { useVehicles } from '@/features/vehicles/hooks/use-vehicles.ts';
import { useAcceptHandover } from '../hooks/use-custody.ts';
import { getAcceptErrorMessage, isCustodyExpiryError } from '../services/custody.service.ts';
import {
	CustodyPageHeader,
	CustodySectionCard,
	custodyPrimaryButtonClass,
	custodySecondaryButtonClass,
	formatDateTime,
} from './custody-ui.tsx';
import { QrScannerField } from './qr-scanner-field.tsx';

export function PickupScreen() {
	const [vehicleId, setVehicleId] = useState('');
	const [fieldError, setFieldError] = useState<string | undefined>(undefined);
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [wasExpired, setWasExpired] = useState(false);
	const [accepted, setAccepted] = useState<Handover | null>(null);
	const acceptHandover = useAcceptHandover();
	const locationsQuery = useLocations();
	const vehiclesQuery = useVehicles({});
	const isPending = acceptHandover.isPending;
	const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data]);
	const scannedId = normalizeScannedId(vehicleId);

	const sourceLocationName = accepted?.fromLocationId
		? (locations.find((location) => location.id === accepted.fromLocationId)?.name ??
			accepted.fromLocationId)
		: undefined;
	const targetLocationName = accepted?.targetLocationId
		? (locations.find((location) => location.id === accepted.targetLocationId)?.name ??
			accepted.targetLocationId)
		: undefined;

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isPending) {
			return;
		}
		setSubmitError(undefined);
		setWasExpired(false);
		const result = buildAcceptHandoverRequest(vehicleId);
		if (!result.ok) {
			setFieldError(result.error);
			return;
		}
		setFieldError(undefined);
		acceptHandover.mutate(result.data, {
			onSuccess: (handover) => {
				setAccepted(handover);
			},
			onError: (error) => {
				setWasExpired(isCustodyExpiryError(error));
				setSubmitError(getAcceptErrorMessage(error));
			},
		});
	}

	function reset() {
		setAccepted(null);
		setVehicleId('');
		setFieldError(undefined);
		setSubmitError(undefined);
		setWasExpired(false);
	}

	return (
		<section aria-labelledby="pickup-heading" className="space-y-6">
			<div id="pickup-heading">
				<CustodyPageHeader
					title="Accept a pickup"
					description="Scan the bike QR to confirm you are taking custody. Only the runner assigned to this handover can accept it."
				/>
			</div>

			{accepted !== null && (
				<div
					role="status"
					className="space-y-3 rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-5 shadow-sm"
				>
					<h2 className="text-base font-semibold text-[var(--text)]">Pickup accepted</h2>
					<p className="text-sm leading-6 text-[var(--text-muted)]">
						Vehicle{' '}
						<span className="font-mono text-xs font-semibold text-[var(--text)]">
							{accepted.vehicleId}
						</span>{' '}
						is now in your custody via{' '}
						{HANDOVER_MEDIUM_LABELS[accepted.medium].toLowerCase()}.
						{sourceLocationName ? (
							<>
								{' '}
								It left{' '}
								<span className="font-semibold text-[var(--text)]">
									{sourceLocationName}
								</span>
								.
							</>
						) : null}
						{targetLocationName ? (
							<>
								{' '}
								Deliver it to{' '}
								<span className="font-semibold text-[var(--text)]">
									{targetLocationName}
								</span>
								.
							</>
						) : null}
					</p>
					<div className="flex flex-wrap gap-2">
						<Link to="/custody/dropoff" className={custodyPrimaryButtonClass}>
							Continue to dropoff
						</Link>
						<button
							type="button"
							onClick={reset}
							className={custodySecondaryButtonClass}
						>
							Accept another pickup
						</button>
					</div>
				</div>
			)}

			<CustodySectionCard title="Scan the vehicle QR">
				<form noValidate onSubmit={handleSubmit} className="space-y-4">
					{submitError !== undefined && (
						<div
							role="alert"
							className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm leading-5 text-[var(--danger-text)]"
						>
							<p>{submitError}</p>
							{wasExpired && (
								<p className="mt-1 font-semibold">
									This pickup window has closed. Ask the initiator to dispatch the
									vehicle again, then scan the bike QR within{' '}
									{HANDOVER_TTL_SECONDS / 60} minutes.
								</p>
							)}
						</div>
					)}
					<QrScannerField
						label="Vehicle QR"
						value={vehicleId}
						onChange={(value) => {
							setVehicleId(value);
							setFieldError(undefined);
							setSubmitError(undefined);
							setWasExpired(false);
						}}
						error={fieldError}
						hint="Scan the QR on the bike you are about to collect."
						placeholder="Vehicle ID (UUID)"
						disabled={isPending}
					/>
					{scannedId !== null && (
						<p role="status" className="text-sm text-[var(--text-muted)]">
							Scanned vehicle:{' '}
							<span className="font-mono text-xs font-semibold text-[var(--text)]">
								{scannedId}
							</span>
						</p>
					)}
					<button
						type="submit"
						disabled={isPending || scannedId === null}
						aria-busy={isPending}
						className={`${custodyPrimaryButtonClass} w-full sm:w-auto`}
					>
						{isPending && (
							<span
								aria-hidden="true"
								className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
							/>
						)}
						{isPending ? 'Accepting pickup…' : 'Accept pickup'}
					</button>
					{vehiclesQuery.isFetching && !vehiclesQuery.isLoading ? (
						<p role="status" className="text-xs text-[var(--text-subtle)]">
							Refreshing your held vehicle…
						</p>
					) : null}
					{accepted?.expiresAt ? (
						<p className="sr-only">
							Handover expires at {formatDateTime(accepted.expiresAt)}
						</p>
					) : null}
				</form>
			</CustodySectionCard>
		</section>
	);
}
