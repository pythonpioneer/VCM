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
import { useAcceptHandover } from '../hooks/use-custody.ts';
import { getAcceptErrorMessage, isCustodyExpiryError } from '../services/custody.service.ts';
import {
	CustodyPageHeader,
	CustodySectionCard,
	custodyPrimaryButtonClass,
	custodySecondaryButtonClass,
} from './custody-ui.tsx';
import { QrScannerField } from './qr-scanner-field.tsx';

export function ReceiveScreen() {
	const [vehicleId, setVehicleId] = useState('');
	const [fieldError, setFieldError] = useState<string | undefined>(undefined);
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [wasExpired, setWasExpired] = useState(false);
	const [accepted, setAccepted] = useState<Handover | null>(null);
	const acceptHandover = useAcceptHandover();
	const locationsQuery = useLocations();
	const isPending = acceptHandover.isPending;
	const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data]);
	const scannedId = normalizeScannedId(vehicleId);

	const destinationName = accepted?.toLocationId
		? (locations.find((location) => location.id === accepted.toLocationId)?.name ??
			accepted.toLocationId)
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
		<section aria-labelledby="receive-heading" className="space-y-6">
			<div id="receive-heading">
				<CustodyPageHeader
					title="Receive a vehicle"
					description="Scan the arriving bike QR to accept it into your location's custody. This completes handovers from both runners and logistic services."
				/>
			</div>

			{accepted !== null && (
				<div
					role="status"
					className="space-y-3 rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-5 shadow-sm"
				>
					<h2 className="text-base font-semibold text-[var(--text)]">Vehicle received</h2>
					<p className="text-sm leading-6 text-[var(--text-muted)]">
						Custody of vehicle{' '}
						<span className="font-mono text-xs font-semibold text-[var(--text)]">
							{accepted.vehicleId}
						</span>{' '}
						was accepted via {HANDOVER_MEDIUM_LABELS[accepted.medium].toLowerCase()}
						{accepted.logisticServiceVehicleNumber ? (
							<>
								{' '}
								(logistic vehicle{' '}
								<span className="font-semibold text-[var(--text)]">
									{accepted.logisticServiceVehicleNumber}
								</span>
								)
							</>
						) : null}
						{destinationName ? (
							<>
								{' '}
								into{' '}
								<span className="font-semibold text-[var(--text)]">
									{destinationName}
								</span>
							</>
						) : null}
						.
					</p>
					<div className="flex flex-wrap gap-2">
						<Link to="/vehicles" className={custodyPrimaryButtonClass}>
							View vehicles
						</Link>
						<button
							type="button"
							onClick={reset}
							className={custodySecondaryButtonClass}
						>
							Receive another vehicle
						</button>
					</div>
				</div>
			)}

			<CustodySectionCard title="Scan the arriving vehicle QR">
				<form noValidate onSubmit={handleSubmit} className="space-y-4">
					{submitError !== undefined && (
						<div
							role="alert"
							className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm leading-5 text-[var(--danger-text)]"
						>
							<p>{submitError}</p>
							{wasExpired && (
								<p className="mt-1 font-semibold">
									The runner handover window has closed. Ask the initiator to
									dispatch the vehicle again ({HANDOVER_TTL_SECONDS / 60}-minute
									window).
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
						hint="Scan the QR on the bike that just arrived."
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
						{isPending ? 'Accepting vehicle…' : 'Accept vehicle'}
					</button>
				</form>
			</CustodySectionCard>
		</section>
	);
}
