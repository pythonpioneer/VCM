import { canGenerateQrCodes, type LocationListItem } from '@vcm/shared/contracts';
import { useState } from 'react';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { QrCodeDialog } from '@/features/qr/components/qr-code-dialog.tsx';
import { useLocations } from '../hooks/use-locations.ts';
import { getLocationsErrorMessage } from '../services/location.service.ts';

const SKELETON_KEYS = ['one', 'two', 'three', 'four'];

function formatLocationType(type: LocationListItem['type']): string {
	return type
		.toLowerCase()
		.split('_')
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join(' ');
}

export function LocationList() {
	const session = useAuthSession();
	const locationsQuery = useLocations();
	const [qrLocation, setQrLocation] = useState<LocationListItem | undefined>(undefined);
	const employee = session.employee;
	const canGenerateQr = employee !== null && canGenerateQrCodes(employee.role);
	const locations = locationsQuery.data?.locations ?? [];
	const total = locationsQuery.data?.total ?? 0;

	return (
		<section aria-labelledby="locations-heading" className="space-y-5">
			<div>
				<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
					Network
				</p>
				<h1
					id="locations-heading"
					className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl"
				>
					Locations
				</h1>
				<p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-subtle)]">
					Operational locations used for vehicle custody and movement.
					{canGenerateQr ? ' Select a location to generate its QR code.' : ''}
				</p>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2">
				<p role="status" aria-live="polite" className="text-sm text-[var(--text-muted)]">
					{locationsQuery.isLoading
						? 'Loading locations…'
						: `${total} ${total === 1 ? 'location' : 'locations'}`}
					{locationsQuery.isFetching && !locationsQuery.isLoading ? ' · Updating…' : ''}
				</p>
				<button
					type="button"
					onClick={() => {
						locationsQuery.refetch().catch(() => undefined);
					}}
					className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-3.5 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
				>
					Refresh
				</button>
			</div>

			{locationsQuery.isLoading ? (
				<div className="space-y-3">
					{SKELETON_KEYS.map((key) => (
						<div
							key={key}
							className="h-20 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)]"
						/>
					))}
				</div>
			) : locationsQuery.isError ? (
				<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						Locations could not be loaded
					</h2>
					<p role="alert" className="mt-2 text-sm text-[var(--text-muted)]">
						{getLocationsErrorMessage(locationsQuery.error)}
					</p>
					<button
						type="button"
						onClick={() => {
							locationsQuery.refetch().catch(() => undefined);
						}}
						className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						Try again
					</button>
				</div>
			) : locations.length === 0 ? (
				<div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						No locations found
					</h2>
					<p className="mt-2 text-sm text-[var(--text-subtle)]">
						Locations configured for the system will appear here.
					</p>
				</div>
			) : (
				<div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-sm">
					<div className="hidden overflow-x-auto md:block">
						<table className="w-full border-collapse text-left text-sm">
							<thead className="bg-[var(--bg-soft)] text-xs tracking-wider text-[var(--text-subtle)] uppercase">
								<tr>
									<th scope="col" className="px-5 py-3 font-semibold">
										Location
									</th>
									<th scope="col" className="px-5 py-3 font-semibold">
										Type
									</th>
									<th scope="col" className="px-5 py-3 font-semibold">
										Status
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border)]">
								{locations.map((location) => (
									<tr
										key={location.id}
										className={
											canGenerateQr
												? 'cursor-pointer transition hover:bg-[var(--bg-soft)]/70'
												: ''
										}
										onClick={
											canGenerateQr
												? () => setQrLocation(location)
												: undefined
										}
										onKeyDown={
											canGenerateQr
												? (e) => {
														if (e.key === 'Enter' || e.key === ' ') {
															e.preventDefault();
															setQrLocation(location);
														}
													}
												: undefined
										}
										tabIndex={canGenerateQr ? 0 : undefined}
										aria-label={
											canGenerateQr
												? `Generate QR code for ${location.name}`
												: undefined
										}
									>
										<td className="px-5 py-4">
											<p className="font-semibold text-[var(--text)]">
												{location.name}
											</p>
											<p className="mt-0.5 font-mono text-xs text-[var(--text-subtle)]">
												{location.code}
											</p>
											{canGenerateQr && (
												<p className="mt-1 text-xs font-medium text-sky-700 dark:text-sky-300">
													Generate QR code
												</p>
											)}
										</td>
										<td className="px-5 py-4 text-[var(--text-muted)]">
											{formatLocationType(location.type)}
										</td>
										<td className="px-5 py-4">
											<span
												className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
													location.isActive
														? 'bg-[var(--success-bg)] text-[var(--success-text)]'
														: 'bg-[var(--bg-soft)] text-[var(--text-subtle)]'
												}`}
											>
												<span
													aria-hidden="true"
													className={`h-1.5 w-1.5 rounded-full ${location.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`}
												/>
												{location.isActive ? 'Active' : 'Inactive'}
											</span>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>

					<ul className="space-y-3 p-3 md:hidden">
						{locations.map((location) => {
							const card = (
								<>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0">
											<p className="font-semibold text-[var(--text)]">
												{location.name}
											</p>
											<p className="mt-0.5 font-mono text-xs text-[var(--text-subtle)]">
												{location.code}
											</p>
										</div>
										<span
											className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
												location.isActive
													? 'bg-[var(--success-bg)] text-[var(--success-text)]'
													: 'bg-[var(--bg-soft)] text-[var(--text-subtle)]'
											}`}
										>
											{location.isActive ? 'Active' : 'Inactive'}
										</span>
									</div>
									<p className="mt-2 text-sm text-[var(--text-muted)]">
										{formatLocationType(location.type)}
									</p>
									{canGenerateQr && (
										<p className="mt-3 text-sm font-medium text-sky-700 dark:text-sky-300">
											Generate QR code
										</p>
									)}
								</>
							);
							return canGenerateQr ? (
								<li key={location.id}>
									<button
										type="button"
										onClick={() => setQrLocation(location)}
										aria-label={`Generate QR code for ${location.name}`}
										className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 text-left shadow-sm transition hover:bg-[var(--bg-soft)]/70 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
									>
										{card}
									</button>
								</li>
							) : (
								<li
									key={location.id}
									className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm"
								>
									{card}
								</li>
							);
						})}
					</ul>
				</div>
			)}

			{qrLocation !== undefined && (
				<QrCodeDialog
					target={{ kind: 'location', locationId: qrLocation.id }}
					title={qrLocation.name}
					subtitle="Print or place this code at the location so employees can scan it during custody transfers."
					fileName={`${qrLocation.code}-qr.png`}
					details={[
						{ label: 'Name', value: qrLocation.name },
						{ label: 'Code', value: qrLocation.code, mono: true },
						{ label: 'Type', value: formatLocationType(qrLocation.type) },
					]}
					onClose={() => setQrLocation(undefined)}
				/>
			)}
		</section>
	);
}
