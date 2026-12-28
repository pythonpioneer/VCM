import {
	canDispatchCustody,
	canPickupVehicle,
	canReceiveCustody,
	findHeldVehicle,
	HANDOVER_TTL_SECONDS,
	VEHICLE_STATUS_LABELS,
} from '@vcm/shared/contracts';
import { Link } from 'react-router';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { useVehicles } from '@/features/vehicles/hooks/use-vehicles.ts';
import { getVehicleListErrorMessage } from '@/features/vehicles/services/vehicle.service.ts';
import { CustodyPageHeader } from './custody-ui.tsx';

const HOW_IT_WORKS_STEPS = [
	'Dispatch scans the bike QR, picks a destination, and chooses a runner or a logistic service.',
	'A runner accepts the pickup by scanning the same bike QR, taking custody of the vehicle.',
	'At the destination the runner scans the location QR to request the final handover.',
	'Destination staff scan the bike QR to accept the vehicle and complete the transfer.',
] as const;

const cardClass =
	'block rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-5 shadow-sm transition hover:border-sky-500/40 focus:outline-none focus:ring-4 focus:ring-sky-500/20';

export function CustodyHub() {
	const session = useAuthSession();
	const employee = session.employee;
	if (employee === null) {
		return null;
	}

	const canDispatch = canDispatchCustody(employee.role);
	const canReceive = canReceiveCustody(employee.role);
	const isRunner = canPickupVehicle(employee.role);

	return (
		<section aria-labelledby="custody-heading" className="space-y-6">
			<div id="custody-heading">
				<CustodyPageHeader
					title="Vehicle custody"
					description="Move vehicles between locations with QR-verified handovers. Every scan is checked by the server before custody changes."
				/>
			</div>

			{isRunner && <RunnerHeldVehicle employeeId={employee.id} />}

			<div className="grid gap-4 md:grid-cols-2">
				{canDispatch && (
					<Link to="/custody/dispatch" className={cardClass}>
						<h2 className="text-base font-semibold text-[var(--text)]">
							Dispatch a vehicle
						</h2>
						<p className="mt-1 text-sm leading-6 text-[var(--text-subtle)]">
							Scan a vehicle, choose a destination, and send it with a runner or a
							logistic service.
						</p>
					</Link>
				)}
				{canReceive && (
					<Link to="/custody/receive" className={cardClass}>
						<h2 className="text-base font-semibold text-[var(--text)]">
							Receive a vehicle
						</h2>
						<p className="mt-1 text-sm leading-6 text-[var(--text-subtle)]">
							Scan the bike QR when it arrives at your location to accept custody.
						</p>
					</Link>
				)}
				{isRunner && (
					<>
						<Link to="/custody/pickup" className={cardClass}>
							<h2 className="text-base font-semibold text-[var(--text)]">
								Accept a pickup
							</h2>
							<p className="mt-1 text-sm leading-6 text-[var(--text-subtle)]">
								Scan the bike QR to confirm you are taking custody of the vehicle.
							</p>
						</Link>
						<Link to="/custody/dropoff" className={cardClass}>
							<h2 className="text-base font-semibold text-[var(--text)]">
								Request a dropoff
							</h2>
							<p className="mt-1 text-sm leading-6 text-[var(--text-subtle)]">
								Scan the destination location QR once you arrive with the vehicle.
							</p>
						</Link>
					</>
				)}
			</div>

			<section className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-5 shadow-sm sm:p-6">
				<h2 className="text-base font-semibold text-[var(--text)]">How custody moves</h2>
				<ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-[var(--text-muted)]">
					{HOW_IT_WORKS_STEPS.map((step) => (
						<li key={step}>{step}</li>
					))}
				</ol>
				<p className="mt-3 text-xs leading-5 text-[var(--text-subtle)]">
					Runner handovers expire after {HANDOVER_TTL_SECONDS / 60} minutes. Logistic
					service handovers have no expiry. Custody only changes when the assigned person
					scans the bike QR.
				</p>
			</section>
		</section>
	);
}

function RunnerHeldVehicle({ employeeId }: { employeeId: string }) {
	const vehiclesQuery = useVehicles({});
	const heldVehicle = findHeldVehicle(vehiclesQuery.data?.vehicles ?? [], employeeId);

	if (vehiclesQuery.isLoading) {
		return (
			<div
				role="status"
				className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-5 text-sm text-[var(--text-subtle)] shadow-sm"
			>
				Checking the vehicle in your custody…
			</div>
		);
	}

	if (vehiclesQuery.isError && vehiclesQuery.data === undefined) {
		return (
			<div
				role="alert"
				className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger-text)]"
			>
				<span>{getVehicleListErrorMessage(vehiclesQuery.error)}</span>
				<button
					type="button"
					onClick={() => {
						vehiclesQuery.refetch().catch(() => undefined);
					}}
					className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
				>
					Retry
				</button>
			</div>
		);
	}

	if (heldVehicle === null) {
		return (
			<div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-solid)] p-5 shadow-sm">
				<h2 className="text-base font-semibold text-[var(--text)]">
					No vehicle in your custody
				</h2>
				<p className="mt-1 text-sm leading-6 text-[var(--text-subtle)]">
					When a handover is dispatched to you, accept the pickup by scanning the bike QR
					to take custody.
				</p>
			</div>
		);
	}

	const vehicleName = [heldVehicle.brand, heldVehicle.model, heldVehicle.variant]
		.filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
		.join(' ');

	return (
		<div className="rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-5 shadow-sm">
			<p className="text-xs font-semibold tracking-[0.18em] text-[var(--success-text)] uppercase">
				In your custody
			</p>
			<h2 className="mt-1.5 text-lg font-semibold text-[var(--text)]">
				{vehicleName || heldVehicle.vehicleCode}
			</h2>
			<p className="mt-1 text-sm text-[var(--text-muted)]">
				{heldVehicle.vehicleCode} · {VEHICLE_STATUS_LABELS[heldVehicle.status]}
				{heldVehicle.registrationNumber ? ` · ${heldVehicle.registrationNumber}` : ''}
			</p>
			<p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
				Deliver it to the assigned destination, then request a dropoff there.
			</p>
		</div>
	);
}
