import {
	HANDOVER_MEDIUM_LABELS,
	HANDOVER_STATUS_LABELS,
	type HistoryEmployeeSummary,
	type HistoryLocationSummary,
	VEHICLE_STATUS_LABELS,
	type VehicleHistoryResponse,
} from '@vcm/shared/contracts';
import type { ReactNode } from 'react';

interface Props {
	history: VehicleHistoryResponse;
}

function formatDateTime(value: string | null): string {
	if (value === null || value.trim().length === 0) return '—';
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}

function formatEmployee(value: HistoryEmployeeSummary | null): string {
	if (value === null) return '—';
	return `${value.name} (${value.employeeCode})`;
}

function formatLocation(value: HistoryLocationSummary | null): string {
	if (value === null) return '—';
	return `${value.name} (${value.code})`;
}

function formatParty(
	type: 'LOCATION' | 'EMPLOYEE',
	location: HistoryLocationSummary | null,
	employee: HistoryEmployeeSummary | null,
): string {
	if (type === 'LOCATION') return formatLocation(location);
	return formatEmployee(employee);
}

function statusTone(status: string): string {
	switch (status) {
		case 'ACCEPTED':
			return 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200';
		case 'PENDING':
			return 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-200';
		case 'REJECTED':
		case 'CANCELLED':
		case 'EXPIRED':
			return 'border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-200';
		default:
			return 'border-slate-500/25 bg-slate-500/10 text-slate-700 dark:text-slate-300';
	}
}

function Badge({ children, tone }: { children: ReactNode; tone: string }) {
	return (
		<span
			className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tone}`}
		>
			{children}
		</span>
	);
}

function Meta({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="min-w-0">
			<dt className="text-[11px] font-semibold tracking-wide text-[var(--text-subtle)] uppercase">
				{label}
			</dt>
			<dd className="mt-1 text-sm break-words text-[var(--text)]">{value}</dd>
		</div>
	);
}

function EmptyState({ message }: { message: string }) {
	return (
		<div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-soft)] px-4 py-5 text-sm text-[var(--text-subtle)]">
			{message}
		</div>
	);
}

export function VehicleHistoryPanel({ history }: Props) {
	const { vehicle } = history;
	return (
		<div className="space-y-5">
			<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm">
				<div className="flex flex-wrap items-start justify-between gap-3">
					<div>
						<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
							Vehicle
						</p>
						<h2 className="mt-1 text-xl font-semibold tracking-tight text-[var(--text)]">
							{vehicle.vehicleCode}
						</h2>
						<p className="mt-1 text-sm text-[var(--text-subtle)]">
							Registration: {vehicle.registrationNumber ?? '—'}
						</p>
					</div>
					<Badge tone="border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-200">
						{VEHICLE_STATUS_LABELS[vehicle.status]}
					</Badge>
				</div>
			</div>

			<section className="space-y-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--text)]">Movements</h3>
					<p className="text-sm text-[var(--text-subtle)]">
						Accepted custody moves, newest first.
					</p>
				</div>
				{history.movements.length === 0 ? (
					<EmptyState message="No accepted movements recorded yet." />
				) : (
					<ol className="space-y-3">
						{history.movements.map((movement) => (
							<li
								key={movement.id}
								className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm"
							>
								<div className="flex flex-wrap items-center gap-2">
									<Badge tone={statusTone('ACCEPTED')}>Accepted</Badge>
									<Badge tone="border-slate-500/20 bg-slate-500/10 text-slate-700 dark:text-slate-300">
										{HANDOVER_MEDIUM_LABELS[movement.medium]}
									</Badge>
									<span className="text-xs text-[var(--text-subtle)]">
										{formatDateTime(movement.movedAt)}
									</span>
								</div>
								<dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
									<Meta
										label="From"
										value={formatParty(
											movement.fromType,
											movement.fromLocation,
											movement.fromEmployee,
										)}
									/>
									<Meta
										label="To"
										value={formatParty(
											movement.toType,
											movement.toLocation,
											movement.toEmployee,
										)}
									/>
									<Meta
										label="Initiated by"
										value={formatEmployee(movement.initiatedBy)}
									/>
									<Meta
										label="Accepted by"
										value={formatEmployee(movement.acceptedBy)}
									/>
									{movement.logisticServiceVehicleNumber && (
										<Meta
											label="Logistics vehicle"
											value={movement.logisticServiceVehicleNumber}
										/>
									)}
									{movement.remarks && (
										<Meta label="Remarks" value={movement.remarks} />
									)}
								</dl>
							</li>
						))}
					</ol>
				)}
			</section>

			<section className="space-y-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--text)]">Status changes</h3>
					<p className="text-sm text-[var(--text-subtle)]">
						Lifecycle status updates recorded with custody changes.
					</p>
				</div>
				{history.statusHistory.length === 0 ? (
					<EmptyState message="No status changes recorded yet." />
				) : (
					<ol className="space-y-3">
						{history.statusHistory.map((entry) => (
							<li
								key={entry.id}
								className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm"
							>
								<div className="flex flex-wrap items-center gap-2 text-sm">
									<Badge tone="border-slate-500/20 bg-slate-500/10 text-slate-700 dark:text-slate-300">
										{VEHICLE_STATUS_LABELS[entry.fromStatus]}
									</Badge>
									<span className="text-[var(--text-subtle)]" aria-hidden="true">
										→
									</span>
									<Badge tone="border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-200">
										{VEHICLE_STATUS_LABELS[entry.toStatus]}
									</Badge>
									<span className="text-xs text-[var(--text-subtle)]">
										{formatDateTime(entry.changedAt)}
									</span>
								</div>
								<dl className="mt-3 grid gap-3 sm:grid-cols-2">
									<Meta
										label="Changed by"
										value={formatEmployee(entry.changedBy)}
									/>
									<Meta
										label="Handover"
										value={
											<span className="font-mono text-xs">
												{entry.handoverId}
											</span>
										}
									/>
								</dl>
							</li>
						))}
					</ol>
				)}
			</section>

			<section className="space-y-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--text)]">
						Handover attempts
					</h3>
					<p className="text-sm text-[var(--text-subtle)]">
						Full audit trail including pending, rejected, cancelled, and expired
						attempts.
					</p>
				</div>
				{history.handovers.length === 0 ? (
					<EmptyState message="No handover attempts recorded yet." />
				) : (
					<ol className="space-y-3">
						{history.handovers.map((handover) => (
							<li
								key={handover.id}
								className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm"
							>
								<div className="flex flex-wrap items-center gap-2">
									<Badge tone={statusTone(handover.status)}>
										{HANDOVER_STATUS_LABELS[handover.status]}
									</Badge>
									<Badge tone="border-slate-500/20 bg-slate-500/10 text-slate-700 dark:text-slate-300">
										{HANDOVER_MEDIUM_LABELS[handover.medium]}
									</Badge>
									<span className="text-xs text-[var(--text-subtle)]">
										Created {formatDateTime(handover.createdAt)}
									</span>
								</div>
								<dl className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
									<Meta
										label="From"
										value={formatParty(
											handover.fromType,
											handover.fromLocation,
											handover.fromEmployee,
										)}
									/>
									<Meta
										label="To"
										value={formatParty(
											handover.toType,
											handover.toLocation,
											handover.toEmployee,
										)}
									/>
									<Meta
										label="Target location"
										value={formatLocation(handover.targetLocation)}
									/>
									<Meta
										label="Initiated by"
										value={formatEmployee(handover.initiatedBy)}
									/>
									<Meta
										label="Responded by"
										value={formatEmployee(handover.respondedBy)}
									/>
									<Meta
										label="Responded at"
										value={formatDateTime(handover.respondedAt)}
									/>
									<Meta
										label="Expires at"
										value={formatDateTime(handover.expiresAt)}
									/>
									{handover.logisticServiceVehicleNumber && (
										<Meta
											label="Logistics vehicle"
											value={handover.logisticServiceVehicleNumber}
										/>
									)}
									{handover.remarks && (
										<Meta label="Remarks" value={handover.remarks} />
									)}
								</dl>
							</li>
						))}
					</ol>
				)}
			</section>
		</div>
	);
}
