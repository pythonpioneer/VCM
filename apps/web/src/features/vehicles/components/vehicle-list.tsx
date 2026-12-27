import {
	canCreateVehicles,
	VEHICLE_STATUS_LABELS,
	type VehicleListItem,
	type VehicleStatus,
} from '@vcm/shared/contracts';
import { useState } from 'react';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { useLocations } from '@/features/locations/hooks/use-locations.ts';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service.ts';
import { useVehicles } from '../hooks/use-vehicles.ts';
import { getVehicleListErrorMessage } from '../services/vehicle.service.ts';
import { CreateVehicleDialog } from './create-vehicle-dialog.tsx';

const SKELETON_KEYS = ['one', 'two', 'three', 'four', 'five'];

const STATUS_TONE: Record<VehicleStatus, string> = {
	PROCURED: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-200',
	IN_TRANSIT: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-200',
	IN_INVENTORY: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200',
	UNDER_REPAIR: 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-200',
	SOLD: 'border-slate-500/25 bg-slate-500/10 text-slate-700 dark:text-slate-300',
};

function getVehicleName(vehicle: VehicleListItem): string {
	const parts = [vehicle.brand, vehicle.model, vehicle.variant].filter(
		(part): part is string => typeof part === 'string' && part.trim().length > 0,
	);
	return parts.length > 0 ? parts.join(' ') : vehicle.vehicleCode;
}

function formatLocation(name: string | null): string {
	return name && name.trim().length > 0 ? name : 'Not assigned';
}

function formatCustodian(name: string | null): string {
	return name && name.trim().length > 0 ? name : 'Unassigned';
}

function formatValue(value: string | null): string {
	return value && value.trim().length > 0 ? value : '—';
}

function StatusBadge({ status }: { status: VehicleStatus }) {
	return (
		<span
			className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${STATUS_TONE[status]}`}
		>
			{VEHICLE_STATUS_LABELS[status]}
		</span>
	);
}

export function VehicleList() {
	const session = useAuthSession();
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [createdNotice, setCreatedNotice] = useState<string | undefined>(undefined);
	const vehiclesQuery = useVehicles();
	const locationsQuery = useLocations();
	const vehicles = vehiclesQuery.data?.vehicles ?? [];
	const total = vehiclesQuery.data?.total ?? 0;
	const employee = session.employee;
	const canCreate = employee !== null && canCreateVehicles(employee.role);

	return (
		<section aria-labelledby="vehicles-heading" className="space-y-5">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
						Fleet
					</p>
					<h1
						id="vehicles-heading"
						className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl"
					>
						Vehicles
					</h1>
					<p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-subtle)]">
						Track vehicle inventory, current location, and custody at a glance.
					</p>
				</div>

				{canCreate && (
					<button
						type="button"
						onClick={() => {
							setCreatedNotice(undefined);
							setIsCreateOpen(true);
						}}
						className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						Add vehicle
					</button>
				)}
			</div>

			{createdNotice !== undefined && (
				<div
					role="status"
					className="flex items-start justify-between gap-3 rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-4 py-3 text-sm text-[var(--success-text)]"
				>
					<span>{createdNotice}</span>
					<button
						type="button"
						onClick={() => setCreatedNotice(undefined)}
						className="rounded-md px-2 text-xs font-semibold underline-offset-2 hover:underline focus:outline-none focus:ring-2 focus:ring-sky-500/30"
					>
						Dismiss
					</button>
				</div>
			)}

			<div className="flex flex-wrap items-center justify-between gap-2">
				<p role="status" aria-live="polite" className="text-sm text-[var(--text-muted)]">
					{vehiclesQuery.isLoading
						? 'Loading vehicles…'
						: `${total} ${total === 1 ? 'vehicle' : 'vehicles'}`}
					{vehiclesQuery.isFetching && !vehiclesQuery.isLoading ? ' · Updating…' : ''}
				</p>
				{!vehiclesQuery.isLoading && vehiclesQuery.data !== undefined && (
					<button
						type="button"
						onClick={() => {
							vehiclesQuery.refetch().catch(() => undefined);
						}}
						className="inline-flex min-h-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-3 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						Refresh
					</button>
				)}
			</div>

			{vehiclesQuery.isError && vehiclesQuery.data !== undefined && (
				<div
					role="alert"
					className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger-text)]"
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
			)}

			{vehiclesQuery.isLoading ? (
				<VehicleListSkeleton />
			) : vehiclesQuery.isError && vehiclesQuery.data === undefined ? (
				<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						Vehicles could not be loaded
					</h2>
					<p role="alert" className="mt-2 text-sm text-[var(--text-muted)]">
						{getVehicleListErrorMessage(vehiclesQuery.error)}
					</p>
					<button
						type="button"
						onClick={() => {
							vehiclesQuery.refetch().catch(() => undefined);
						}}
						className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						Try again
					</button>
				</div>
			) : vehicles.length === 0 ? (
				<div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						No vehicles found
					</h2>
					<p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
						Vehicles available to your role and location will appear here.
					</p>
				</div>
			) : (
				<div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-sm">
					<div className="hidden overflow-x-auto lg:block">
						<table className="min-w-full text-left text-sm">
							<thead className="border-b border-[var(--border)] bg-[var(--bg-soft)] text-xs tracking-wide text-[var(--text-subtle)] uppercase">
								<tr>
									<th scope="col" className="px-4 py-3 font-semibold">
										Vehicle
									</th>
									<th scope="col" className="px-4 py-3 font-semibold">
										Registration
									</th>
									<th scope="col" className="px-4 py-3 font-semibold">
										Status
									</th>
									<th scope="col" className="px-4 py-3 font-semibold">
										Current location
									</th>
									<th scope="col" className="px-4 py-3 font-semibold">
										Custodian
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border)]">
								{vehicles.map((vehicle) => (
									<tr
										key={vehicle.id}
										className="align-top transition hover:bg-[var(--bg-soft)]/70"
									>
										<td className="px-4 py-3.5">
											<p className="font-semibold text-[var(--text)]">
												{getVehicleName(vehicle)}
											</p>
											<p className="mt-1 font-mono text-xs text-[var(--text-subtle)]">
												{vehicle.vehicleCode}
											</p>
											<p className="mt-1 text-xs text-[var(--text-subtle)]">
												Chassis: {vehicle.chassisNumber}
											</p>
										</td>
										<td className="px-4 py-3.5 text-[var(--text-muted)]">
											{formatValue(vehicle.registrationNumber)}
										</td>
										<td className="px-4 py-3.5">
											<StatusBadge status={vehicle.status} />
										</td>
										<td className="px-4 py-3.5 text-[var(--text-muted)]">
											{formatLocation(vehicle.currentLocationName)}
										</td>
										<td className="px-4 py-3.5 text-[var(--text-muted)]">
											{formatCustodian(vehicle.currentCustodianName)}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>

					<div className="divide-y divide-[var(--border)] lg:hidden">
						{vehicles.map((vehicle) => (
							<article key={vehicle.id} className="space-y-3 p-4">
								<div className="flex items-start justify-between gap-3">
									<div className="min-w-0">
										<p className="font-semibold text-[var(--text)]">
											{getVehicleName(vehicle)}
										</p>
										<p className="mt-1 font-mono text-xs text-[var(--text-subtle)]">
											{vehicle.vehicleCode}
										</p>
									</div>
									<StatusBadge status={vehicle.status} />
								</div>
								<dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
									<div>
										<dt className="text-xs font-medium tracking-wide text-[var(--text-subtle)] uppercase">
											Registration
										</dt>
										<dd className="mt-1 text-[var(--text-muted)]">
											{formatValue(vehicle.registrationNumber)}
										</dd>
									</div>
									<div>
										<dt className="text-xs font-medium tracking-wide text-[var(--text-subtle)] uppercase">
											Chassis
										</dt>
										<dd className="mt-1 font-mono text-xs text-[var(--text-muted)]">
											{vehicle.chassisNumber}
										</dd>
									</div>
									<div>
										<dt className="text-xs font-medium tracking-wide text-[var(--text-subtle)] uppercase">
											Location
										</dt>
										<dd className="mt-1 text-[var(--text-muted)]">
											{formatLocation(vehicle.currentLocationName)}
										</dd>
									</div>
									<div>
										<dt className="text-xs font-medium tracking-wide text-[var(--text-subtle)] uppercase">
											Custodian
										</dt>
										<dd className="mt-1 text-[var(--text-muted)]">
											{formatCustodian(vehicle.currentCustodianName)}
										</dd>
									</div>
								</dl>
							</article>
						))}
					</div>
				</div>
			)}

			{isCreateOpen && (
				<CreateVehicleDialog
					locations={locationsQuery.data?.locations ?? []}
					isLocationsLoading={locationsQuery.isLoading}
					locationsError={
						locationsQuery.isError
							? getLocationsErrorMessage(locationsQuery.error)
							: undefined
					}
					onRetryLocations={() => {
						locationsQuery.refetch().catch(() => undefined);
					}}
					onClose={() => setIsCreateOpen(false)}
					onCreated={(vehicle) => {
						setIsCreateOpen(false);
						setCreatedNotice(
							`Created ${vehicle.vehicleCode} (${vehicle.brand} ${vehicle.model}).`,
						);
					}}
				/>
			)}
		</section>
	);
}

function VehicleListSkeleton() {
	return (
		<div
			aria-hidden="true"
			className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-sm"
		>
			<div className="divide-y divide-[var(--border)]">
				{SKELETON_KEYS.map((key) => (
					<div key={key} className="grid gap-3 p-4 sm:grid-cols-5 sm:items-center">
						<div className="space-y-2 sm:col-span-2">
							<div className="h-4 w-44 animate-pulse rounded bg-[var(--bg-soft)]" />
							<div className="h-3 w-28 animate-pulse rounded bg-[var(--bg-soft)]" />
						</div>
						<div className="h-6 w-24 animate-pulse rounded-full bg-[var(--bg-soft)]" />
						<div className="h-4 w-32 animate-pulse rounded bg-[var(--bg-soft)]" />
						<div className="h-4 w-28 animate-pulse rounded bg-[var(--bg-soft)]" />
					</div>
				))}
			</div>
		</div>
	);
}
