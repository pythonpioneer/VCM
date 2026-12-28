import {
	buildDropoffHandoverRequest,
	findHeldVehicle,
	getEligibleDestinations,
	HANDOVER_TTL_SECONDS,
	type Handover,
	type LocationType,
	normalizeScannedId,
	VEHICLE_STATUS_LABELS,
} from '@vcm/shared/contracts';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { useLocations } from '@/features/locations/hooks/use-locations.ts';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service.ts';
import { useVehicles } from '@/features/vehicles/hooks/use-vehicles.ts';
import { getVehicleListErrorMessage } from '@/features/vehicles/services/vehicle.service.ts';
import { useDropoffHandover } from '../hooks/use-custody.ts';
import { getDropoffErrorMessage } from '../services/custody.service.ts';
import {
	CustodyPageHeader,
	CustodySectionCard,
	custodyLabelClass,
	custodyPrimaryButtonClass,
	custodySecondaryButtonClass,
	custodySelectClass,
	custodySelectStyle,
	ExpiryCountdown,
	formatDateTime,
} from './custody-ui.tsx';
import { QrScannerField } from './qr-scanner-field.tsx';

const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
	PROCUREMENT_POINT: 'Procurement point',
	YARD: 'Yard',
	WAREHOUSE: 'Warehouse',
	WORKSHOP: 'Workshop',
	STORE: 'Store',
	CUSTOMER: 'Customer',
};

function getVehicleName(vehicle: {
	brand: string;
	model: string;
	variant: string | null;
	vehicleCode: string;
}): string {
	const parts = [vehicle.brand, vehicle.model, vehicle.variant].filter(
		(part): part is string => typeof part === 'string' && part.trim().length > 0,
	);
	return parts.length > 0 ? parts.join(' ') : vehicle.vehicleCode;
}

export function DropoffScreen() {
	const session = useAuthSession();
	const employee = session.employee;
	const [locationId, setLocationId] = useState('');
	const [fieldError, setFieldError] = useState<string | undefined>(undefined);
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [submitted, setSubmitted] = useState<Handover | null>(null);
	const dropoffHandover = useDropoffHandover();
	const vehiclesQuery = useVehicles({});
	const locationsQuery = useLocations();
	const isPending = dropoffHandover.isPending;

	const vehicles = useMemo(() => vehiclesQuery.data?.vehicles ?? [], [vehiclesQuery.data]);
	const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data]);
	const heldVehicle = employee ? findHeldVehicle(vehicles, employee.id) : null;
	const destinations = useMemo(() => getEligibleDestinations(locations), [locations]);
	const scannedLocationId = normalizeScannedId(locationId);
	const selectedDestination = locations.find((location) => location.id === scannedLocationId);

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isPending || heldVehicle === null) {
			return;
		}
		setSubmitError(undefined);
		const result = buildDropoffHandoverRequest(locationId);
		if (!result.ok) {
			setFieldError(result.error);
			return;
		}
		setFieldError(undefined);
		dropoffHandover.mutate(result.data, {
			onSuccess: (handover) => {
				setSubmitted(handover);
				vehiclesQuery.refetch().catch(() => undefined);
			},
			onError: (error) => {
				setSubmitError(getDropoffErrorMessage(error));
				vehiclesQuery.refetch().catch(() => undefined);
			},
		});
	}

	function reset() {
		setSubmitted(null);
		setLocationId('');
		setFieldError(undefined);
		setSubmitError(undefined);
	}

	if (employee === null) {
		return null;
	}

	if (vehiclesQuery.isLoading) {
		return (
			<section aria-labelledby="dropoff-heading" className="space-y-5">
				<div id="dropoff-heading">
					<CustodyPageHeader
						title="Request a dropoff"
						description="Scan the destination location QR to hand the vehicle over."
					/>
				</div>
				<p
					role="status"
					className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-5 text-sm text-[var(--text-subtle)] shadow-sm"
				>
					Loading the vehicle in your custody…
				</p>
			</section>
		);
	}

	if (vehiclesQuery.isError && vehiclesQuery.data === undefined) {
		return (
			<section aria-labelledby="dropoff-heading" className="space-y-5">
				<div id="dropoff-heading">
					<CustodyPageHeader
						title="Request a dropoff"
						description="Scan the destination location QR to hand the vehicle over."
					/>
				</div>
				<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						Held vehicle could not be loaded
					</h2>
					<p role="alert" className="mt-2 text-sm text-[var(--text-muted)]">
						{getVehicleListErrorMessage(vehiclesQuery.error)}
					</p>
					<button
						type="button"
						onClick={() => {
							vehiclesQuery.refetch().catch(() => undefined);
						}}
						className={`${custodyPrimaryButtonClass} mt-5`}
					>
						Try again
					</button>
				</div>
			</section>
		);
	}

	if (heldVehicle === null) {
		return (
			<section aria-labelledby="dropoff-heading" className="space-y-5">
				<div id="dropoff-heading">
					<CustodyPageHeader
						title="Request a dropoff"
						description="Scan the destination location QR to hand the vehicle over."
					/>
				</div>
				<div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						You are not holding a vehicle
					</h2>
					<p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
						Accept a pickup first. Once a vehicle is in your custody you can request its
						dropoff at the assigned destination.
					</p>
					<Link to="/custody/pickup" className={`${custodyPrimaryButtonClass} mt-5`}>
						Accept a pickup
					</Link>
				</div>
			</section>
		);
	}

	return (
		<section aria-labelledby="dropoff-heading" className="space-y-6">
			<div id="dropoff-heading">
				<CustodyPageHeader
					title="Request a dropoff"
					description="Scan the QR of the destination location you were assigned to deliver to, then confirm. Destination staff complete the transfer by scanning the bike QR."
				/>
			</div>

			<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-5 shadow-sm sm:p-6">
				<p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-subtle)] uppercase">
					In your custody
				</p>
				<h2 className="mt-1.5 text-lg font-semibold text-[var(--text)]">
					{getVehicleName(heldVehicle)}
				</h2>
				<p className="mt-1 text-sm text-[var(--text-muted)]">
					{heldVehicle.vehicleCode} · {VEHICLE_STATUS_LABELS[heldVehicle.status]}
					{heldVehicle.registrationNumber ? ` · ${heldVehicle.registrationNumber}` : ''}
				</p>
			</div>

			{submitted !== null && (
				<div
					role="status"
					className="space-y-3 rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-5 shadow-sm"
				>
					<h2 className="text-base font-semibold text-[var(--text)]">
						Dropoff requested
					</h2>
					<p className="text-sm leading-6 text-[var(--text-muted)]">
						Destination staff must scan the bike QR within {HANDOVER_TTL_SECONDS / 60}{' '}
						minutes to complete the transfer. The vehicle stays in your custody until
						they accept it.
						{submitted.expiresAt ? (
							<>
								{' '}
								Expires at {formatDateTime(submitted.expiresAt)} (
								<ExpiryCountdown expiresAt={submitted.expiresAt} />
								).
							</>
						) : null}
					</p>
					<button type="button" onClick={reset} className={custodySecondaryButtonClass}>
						Request another dropoff scan
					</button>
				</div>
			)}

			<CustodySectionCard title="Scan the destination location QR">
				<form noValidate onSubmit={handleSubmit} className="space-y-4">
					{submitError !== undefined && (
						<div
							role="alert"
							className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm leading-5 text-[var(--danger-text)]"
						>
							{submitError}
						</div>
					)}
					<QrScannerField
						label="Destination location QR"
						value={locationId}
						onChange={(value) => {
							setLocationId(value);
							setFieldError(undefined);
							setSubmitError(undefined);
						}}
						error={fieldError}
						hint="Scan the QR at the destination you were assigned during dispatch."
						placeholder="Location ID (UUID)"
						disabled={isPending}
					/>

					<div className="space-y-1.5">
						<label htmlFor="dropoff-destination" className={custodyLabelClass}>
							No scanner? Pick the destination{' '}
							<span className="font-normal text-[var(--text-subtle)]">
								(optional)
							</span>
						</label>
						{locationsQuery.isError && locationsQuery.data === undefined ? (
							<div
								role="alert"
								className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]"
							>
								<span>{getLocationsErrorMessage(locationsQuery.error)}</span>
								<button
									type="button"
									onClick={() => {
										locationsQuery.refetch().catch(() => undefined);
									}}
									className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
								>
									Retry
								</button>
							</div>
						) : (
							<select
								id="dropoff-destination"
								value={scannedLocationId ?? ''}
								onChange={(event) => {
									setLocationId(event.target.value);
									setFieldError(undefined);
								}}
								disabled={isPending || locationsQuery.isLoading}
								className={custodySelectClass}
								style={custodySelectStyle}
							>
								<option value="">
									{locationsQuery.isLoading
										? 'Loading locations…'
										: destinations.length === 0
											? 'No eligible destinations'
											: 'Select a destination'}
								</option>
								{destinations.map((location) => (
									<option key={location.id} value={location.id}>
										{location.name} ({location.code}) ·{' '}
										{LOCATION_TYPE_LABELS[location.type]}
									</option>
								))}
							</select>
						)}
					</div>

					{selectedDestination ? (
						<p role="status" className="text-sm text-[var(--text-muted)]">
							Destination:{' '}
							<span className="font-semibold text-[var(--text)]">
								{selectedDestination.name} ({selectedDestination.code})
							</span>
						</p>
					) : scannedLocationId !== null ? (
						<p role="status" className="text-sm text-[var(--text-muted)]">
							Scanned destination ID:{' '}
							<span className="font-mono text-xs font-semibold text-[var(--text)]">
								{scannedLocationId}
							</span>
						</p>
					) : null}

					<button
						type="submit"
						disabled={isPending || scannedLocationId === null}
						aria-busy={isPending}
						className={`${custodyPrimaryButtonClass} w-full sm:w-auto`}
					>
						{isPending && (
							<span
								aria-hidden="true"
								className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
							/>
						)}
						{isPending ? 'Requesting dropoff…' : 'Request dropoff'}
					</button>
				</form>
			</CustodySectionCard>
		</section>
	);
}
