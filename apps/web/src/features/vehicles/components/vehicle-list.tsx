import {
	canCreateVehicles,
	canGenerateVehicleQr,
	canReadVehicleHistory,
	normalizeRegistrationNumber,
	normalizeVehicleFilters,
	REGISTRATION_NUMBER_VALIDATION_MESSAGE,
	VEHICLE_STATUS_LABELS,
	type VehicleFilters,
	type VehicleListItem,
	type VehicleSortBy,
	type VehicleSortOrder,
	type VehicleStatus,
} from '@vcm/shared/contracts';
import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { useLocations } from '@/features/locations/hooks/use-locations.ts';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service.ts';
import { QrCodeDialog } from '@/features/qr/components/qr-code-dialog.tsx';
import { useVehicles } from '../hooks/use-vehicles.ts';
import { getVehicleListErrorMessage } from '../services/vehicle.service.ts';
import { CreateVehicleDialog } from './create-vehicle-dialog.tsx';

const SEARCH_DEBOUNCE_MS = 300;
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
function formatDate(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}
function toIsoStartOfDay(value: string): string | undefined {
	if (!value) return undefined;
	const date = new Date(`${value}T00:00:00.000Z`);
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
function toIsoEndOfDay(value: string): string | undefined {
	if (!value) return undefined;
	const date = new Date(`${value}T23:59:59.999Z`);
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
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
	const [searchParams, setSearchParams] = useSearchParams();
	const [searchInput, setSearchInput] = useState(() => searchParams.get('search') ?? '');
	const [debouncedSearch, setDebouncedSearch] = useState(() =>
		(searchParams.get('search') ?? '').trim(),
	);
	const [locationCode, setLocationCode] = useState(() => searchParams.get('locationCode') ?? '');
	const [addedBy, setAddedBy] = useState(() => searchParams.get('addedBy') ?? '');
	const [addedFromDate, setAddedFromDate] = useState(
		() => searchParams.get('addedFromDate') ?? '',
	);
	const [addedToDate, setAddedToDate] = useState(() => searchParams.get('addedToDate') ?? '');
	const [sortBy, setSortBy] = useState<VehicleSortBy>(() =>
		searchParams.get('sortBy') === 'vehicleName' ? 'vehicleName' : 'createdAt',
	);
	const [sortOrder, setSortOrder] = useState<VehicleSortOrder>(() =>
		searchParams.get('sortOrder') === 'asc' ? 'asc' : 'desc',
	);
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [isFilterOpen, setIsFilterOpen] = useState(false);
	const [qrVehicle, setQrVehicle] = useState<VehicleListItem | undefined>(undefined);
	const [createdNotice, setCreatedNotice] = useState<string | undefined>(undefined);
	const lastUrlKeyRef = useRef(searchParams.toString());
	const filterDialogRef = useRef<HTMLDialogElement>(null);

	// Show the filter dialog as a modal once it is mounted; the native dialog
	// handles focus trapping and Escape cancellation.
	useEffect(() => {
		if (!isFilterOpen) return;
		const dialog = filterDialogRef.current;
		if (dialog !== null && !dialog.open) {
			dialog.showModal();
		}
	}, [isFilterOpen]);

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const filters: VehicleFilters = normalizeVehicleFilters({
		search: debouncedSearch,
		locationCode,
		addedBy,
		addedFrom: toIsoStartOfDay(addedFromDate),
		addedTo: toIsoEndOfDay(addedToDate),
		sortBy,
		sortOrder,
	});
	// Default sorting (createdAt/desc) is always present in the query, so only
	// count user-chosen criteria for the badge, empty state, and clear button.
	const isDefaultSort = sortBy === 'createdAt' && sortOrder === 'desc';
	const activeFilterCount =
		(filters.search !== undefined ? 1 : 0) +
		(filters.locationCode !== undefined ? 1 : 0) +
		(filters.addedBy !== undefined ? 1 : 0) +
		(addedFromDate !== '' || addedToDate !== '' ? 1 : 0) +
		(isDefaultSort ? 0 : 1);
	const hasUserFilters = activeFilterCount > 0;

	const urlKey = useMemo(() => {
		const params = new URLSearchParams();
		if (filters.search) params.set('search', filters.search);
		if (filters.locationCode) params.set('locationCode', filters.locationCode);
		if (filters.addedBy) params.set('addedBy', filters.addedBy);
		if (addedFromDate) params.set('addedFromDate', addedFromDate);
		if (addedToDate) params.set('addedToDate', addedToDate);
		if (filters.sortBy) params.set('sortBy', filters.sortBy);
		if (filters.sortOrder) params.set('sortOrder', filters.sortOrder);
		return params.toString();
	}, [
		filters.search,
		filters.locationCode,
		filters.addedBy,
		filters.sortBy,
		filters.sortOrder,
		addedFromDate,
		addedToDate,
	]);

	const currentUrlKey = searchParams.toString();
	useEffect(() => {
		if (currentUrlKey === lastUrlKeyRef.current) return;
		lastUrlKeyRef.current = currentUrlKey;
		const next = new URLSearchParams(currentUrlKey);
		const nextSearch = next.get('search') ?? '';
		setSearchInput(nextSearch);
		setDebouncedSearch(nextSearch.trim());
		setLocationCode(next.get('locationCode') ?? '');
		setAddedBy(next.get('addedBy') ?? '');
		setAddedFromDate(next.get('addedFromDate') ?? '');
		setAddedToDate(next.get('addedToDate') ?? '');
		setSortBy(next.get('sortBy') === 'vehicleName' ? 'vehicleName' : 'createdAt');
		setSortOrder(next.get('sortOrder') === 'asc' ? 'asc' : 'desc');
	}, [currentUrlKey]);

	useEffect(() => {
		if (urlKey === lastUrlKeyRef.current) return;
		lastUrlKeyRef.current = urlKey;
		setSearchParams(new URLSearchParams(urlKey), { replace: true });
	}, [urlKey, setSearchParams]);

	const vehiclesQuery = useVehicles(filters);
	const locationsQuery = useLocations();
	const vehicles = vehiclesQuery.data?.vehicles ?? [];
	const total = vehiclesQuery.data?.total ?? 0;
	const employee = session.employee;
	const canCreate = employee !== null && canCreateVehicles(employee.role);
	const canGenerateQr = employee !== null && canGenerateVehicleQr(employee.role);
	const canViewHistory = employee !== null && canReadVehicleHistory(employee.role);
	const canGenerateQrForVehicle = (vehicle: VehicleListItem): boolean =>
		canGenerateQr &&
		typeof vehicle.registrationNumber === 'string' &&
		vehicle.registrationNumber.trim().length > 0;
	const inputClass =
		'min-h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input)] px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] shadow-sm outline-none transition focus:border-sky-500/50 focus:ring-4 focus:ring-sky-500/10 dark:focus:border-sky-400/60';
	const selectClass = `${inputClass} appearance-none pr-10`;
	const selectStyle = {
		backgroundImage:
			"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%2394a3b8' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.8' d='m6 8 4 4 4-4'/%3E%3C/svg%3E\")",
		backgroundPosition: 'right 0.75rem center',
		backgroundRepeat: 'no-repeat',
		backgroundSize: '1.25rem 1.25rem',
	} as const;

	function clearFilters() {
		setSearchInput('');
		setDebouncedSearch('');
		setLocationCode('');
		setAddedBy('');
		setAddedFromDate('');
		setAddedToDate('');
		setSortBy('createdAt');
		setSortOrder('desc');
	}

	function handleFilterBackdropMouseDown(event: MouseEvent<HTMLDialogElement>) {
		if (event.target === event.currentTarget) {
			setIsFilterOpen(false);
		}
	}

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
				<div className="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onClick={() => setIsFilterOpen(true)}
						aria-haspopup="dialog"
						aria-expanded={isFilterOpen}
						aria-label={
							hasUserFilters
								? `Open vehicle filters (${activeFilterCount} active)`
								: 'Open vehicle filters'
						}
						className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-4 focus:ring-sky-500/20 ${
							hasUserFilters
								? 'border-sky-500/40 bg-sky-500/10 text-sky-700 hover:bg-sky-500/15 dark:text-sky-200'
								: 'border-[var(--border)] bg-[var(--surface-solid)] text-[var(--text-muted)] hover:text-[var(--text)]'
						}`}
					>
						<svg
							aria-hidden="true"
							viewBox="0 0 20 20"
							fill="currentColor"
							className="h-4 w-4"
						>
							<path d="M2.628 1.601C5.028 1.206 7.49 1 10 1s4.973.206 7.372.601a.75.75 0 0 1 .628.74v2.288a2.25 2.25 0 0 1-.659 1.59l-4.682 4.683a2.25 2.25 0 0 0-.659 1.59v3.037c0 .684-.31 1.33-.844 1.757l-1.937 1.55A.75.75 0 0 1 8 18.25v-5.757a2.25 2.25 0 0 0-.659-1.591L2.659 6.22A2.25 2.25 0 0 1 2 4.629V2.34a.75.75 0 0 1 .628-.74Z" />
						</svg>
						Filters
						{hasUserFilters && (
							<span className="inline-flex min-w-5 items-center justify-center rounded-full bg-sky-600 px-1.5 py-0.5 text-xs font-bold text-white dark:bg-sky-400 dark:text-slate-950">
								{activeFilterCount}
							</span>
						)}
					</button>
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

			{canViewHistory && <HistoryLookup />}

			{isFilterOpen && (
				<dialog
					ref={filterDialogRef}
					aria-labelledby="vehicle-filter-title"
					aria-describedby="vehicle-filter-description"
					onCancel={(event) => {
						event.preventDefault();
						setIsFilterOpen(false);
					}}
					onMouseDown={handleFilterBackdropMouseDown}
					className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] p-0 text-[var(--text)] shadow-[0_24px_100px_rgba(15,23,42,0.28)] backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm dark:shadow-[0_24px_100px_rgba(0,0,0,0.65)]"
				>
					<div className="p-5 sm:p-7">
						<div className="flex items-start justify-between gap-4">
							<div>
								<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
									Fleet
								</p>
								<h2
									id="vehicle-filter-title"
									className="mt-1.5 text-2xl font-semibold tracking-tight"
								>
									Filter vehicles
								</h2>
								<p
									id="vehicle-filter-description"
									className="mt-1.5 text-sm leading-6 text-[var(--text-subtle)]"
								>
									Search and narrow the vehicle list. Changes apply as you edit.
								</p>
							</div>
							<button
								type="button"
								onClick={() => setIsFilterOpen(false)}
								aria-label="Close vehicle filters"
								className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-lg text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
							>
								×
							</button>
						</div>

						<div className="mt-6 grid gap-4 sm:grid-cols-2">
							<label className="space-y-1.5 sm:col-span-2">
								<span className="block text-sm font-medium text-[var(--text-muted)]">
									Search
								</span>
								<input
									value={searchInput}
									onChange={(e) => {
										setSearchInput(e.target.value);
										setCreatedNotice(undefined);
									}}
									placeholder="Name, code, chassis, reg..."
									autoComplete="off"
									className={inputClass}
								/>
							</label>
							<label className="space-y-1.5">
								<span className="block text-sm font-medium text-[var(--text-muted)]">
									Location
								</span>
								<select
									value={locationCode}
									onChange={(e) => {
										setLocationCode(e.target.value);
										setCreatedNotice(undefined);
									}}
									disabled={locationsQuery.isLoading || locationsQuery.isError}
									className={selectClass}
									style={selectStyle}
								>
									<option value="">
										{locationsQuery.isLoading
											? 'Loading locations…'
											: locationsQuery.isError
												? 'Locations unavailable'
												: 'All locations'}
									</option>
									{(locationsQuery.data?.locations ?? []).map((location) => (
										<option key={location.id} value={location.code}>
											{location.name} ({location.code})
										</option>
									))}
								</select>
							</label>
							<label className="space-y-1.5">
								<span className="block text-sm font-medium text-[var(--text-muted)]">
									Added by
								</span>
								<input
									value={addedBy}
									onChange={(e) => {
										setAddedBy(e.target.value);
										setCreatedNotice(undefined);
									}}
									placeholder="Employee name"
									autoComplete="off"
									className={inputClass}
								/>
							</label>
							<div className="grid grid-cols-2 gap-3 sm:col-span-2">
								<label className="space-y-1.5">
									<span className="block text-sm font-medium text-[var(--text-muted)]">
										From
									</span>
									<input
										type="date"
										value={addedFromDate}
										onChange={(e) => setAddedFromDate(e.target.value)}
										className={inputClass}
									/>
								</label>
								<label className="space-y-1.5">
									<span className="block text-sm font-medium text-[var(--text-muted)]">
										To
									</span>
									<input
										type="date"
										value={addedToDate}
										onChange={(e) => setAddedToDate(e.target.value)}
										className={inputClass}
									/>
								</label>
							</div>
							<label className="space-y-1.5">
								<span className="block text-sm font-medium text-[var(--text-muted)]">
									Sort by
								</span>
								<select
									value={sortBy}
									onChange={(e) =>
										setSortBy(
											e.target.value === 'vehicleName'
												? 'vehicleName'
												: 'createdAt',
										)
									}
									className={selectClass}
									style={selectStyle}
								>
									<option value="createdAt">Date added</option>
									<option value="vehicleName">Vehicle name</option>
								</select>
							</label>
							<label className="space-y-1.5">
								<span className="block text-sm font-medium text-[var(--text-muted)]">
									Order
								</span>
								<select
									value={sortOrder}
									onChange={(e) =>
										setSortOrder(e.target.value === 'asc' ? 'asc' : 'desc')
									}
									className={selectClass}
									style={selectStyle}
								>
									<option value="desc">Descending</option>
									<option value="asc">Ascending</option>
								</select>
							</label>
						</div>

						{locationsQuery.isError && locationsQuery.data === undefined && (
							<div
								role="alert"
								className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-sm text-[var(--danger-text)]"
							>
								<span>{getLocationsErrorMessage(locationsQuery.error)}</span>
								<button
									type="button"
									onClick={() => {
										locationsQuery.refetch().catch(() => undefined);
									}}
									className="font-semibold underline underline-offset-2"
								>
									Retry
								</button>
							</div>
						)}

						<div className="mt-6 flex flex-wrap items-center justify-end gap-2">
							<button
								type="button"
								onClick={clearFilters}
								disabled={!hasUserFilters}
								className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
							>
								Clear filters
							</button>
							<button
								type="button"
								onClick={() => setIsFilterOpen(false)}
								className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
							>
								Done
							</button>
						</div>
					</div>
				</dialog>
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
						className="font-semibold underline underline-offset-2"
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
						{hasUserFilters ? 'No vehicles match your filters' : 'No vehicles found'}
					</h2>
					<p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
						{hasUserFilters
							? 'Try a different search, location, date range, or sort.'
							: 'Vehicles available to your role and location will appear here.'}
					</p>
					{hasUserFilters && (
						<button
							type="button"
							onClick={clearFilters}
							className="mt-4 inline-flex min-h-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
						>
							Clear filters
						</button>
					)}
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
									<th scope="col" className="px-4 py-3 font-semibold">
										Added
									</th>
									{canViewHistory && (
										<th scope="col" className="px-4 py-3 font-semibold">
											History
										</th>
									)}
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border)]">
								{vehicles.map((vehicle) => {
									const qrEnabled = canGenerateQrForVehicle(vehicle);
									return (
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
												{canGenerateQr &&
													(qrEnabled ? (
														<button
															type="button"
															onClick={() => setQrVehicle(vehicle)}
															aria-label={`Generate QR code for ${getVehicleName(vehicle)}`}
															className="mt-2.5 inline-flex min-h-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-3 text-xs font-semibold text-sky-700 transition hover:bg-[var(--bg-soft)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 dark:text-sky-300"
														>
															Generate QR code
														</button>
													) : (
														<p className="mt-2 text-xs font-medium text-[var(--text-subtle)]">
															Registration required for QR
														</p>
													))}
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
											<td className="px-4 py-3.5 text-[var(--text-muted)]">
												<p>{formatDate(vehicle.createdAt)}</p>
												<p className="mt-1 text-xs text-[var(--text-subtle)]">
													by {vehicle.registeredByPersonName}
												</p>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>

					<div className="divide-y divide-[var(--border)] lg:hidden">
						{vehicles.map((vehicle) => {
							const qrEnabled = canGenerateQrForVehicle(vehicle);
							const card = (
								<>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0">
											<p className="font-semibold text-[var(--text)]">
												{getVehicleName(vehicle)}
											</p>
											<p className="mt-1 font-mono text-xs text-[var(--text-subtle)]">
												{vehicle.vehicleCode}
											</p>
										</div>
										<div className="flex flex-col items-end gap-2">
											<StatusBadge status={vehicle.status} />
											{canViewHistory && (
												<Link
													to={`/vehicles/history?id=${encodeURIComponent(vehicle.id)}`}
													onClick={(event) => event.stopPropagation()}
													className="inline-flex min-h-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-3 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
												>
													History
												</Link>
											)}
										</div>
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
										<div className="col-span-2">
											<dt className="text-xs font-medium tracking-wide text-[var(--text-subtle)] uppercase">
												Added
											</dt>
											<dd className="mt-1 text-[var(--text-muted)]">
												{formatDate(vehicle.createdAt)} by{' '}
												{vehicle.registeredByPersonName}
											</dd>
										</div>
									</dl>
									{canGenerateQr &&
										(qrEnabled ? (
											<button
												type="button"
												onClick={() => setQrVehicle(vehicle)}
												aria-label={`Generate QR code for ${getVehicleName(vehicle)}`}
												className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-sky-700 transition hover:bg-[var(--bg-soft)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 dark:text-sky-300"
											>
												Generate QR code
											</button>
										) : (
											<p className="text-sm font-medium text-[var(--text-subtle)]">
												Registration required for QR
											</p>
										))}
								</>
							);
							return (
								<article key={vehicle.id} className="space-y-3 p-4">
									{card}
								</article>
							);
						})}
					</div>
				</div>
			)}

			{qrVehicle !== undefined && qrVehicle.registrationNumber && (
				<QrCodeDialog
					target={{ kind: 'vehicle', registrationNumber: qrVehicle.registrationNumber }}
					title={getVehicleName(qrVehicle)}
					subtitle="Print this code and stick it on the vehicle. Scanning it starts the verified custody flow for this vehicle."
					fileName={`${qrVehicle.vehicleCode}-qr.png`}
					details={[
						{ label: 'Vehicle', value: getVehicleName(qrVehicle) },
						{ label: 'Code', value: qrVehicle.vehicleCode, mono: true },
						{
							label: 'Registration',
							value: formatValue(qrVehicle.registrationNumber),
							mono: true,
						},
						{ label: 'Status', value: VEHICLE_STATUS_LABELS[qrVehicle.status] },
					]}
					onClose={() => setQrVehicle(undefined)}
				/>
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

function HistoryLookup() {
	const [registrationNumber, setRegistrationNumber] = useState('');
	const [error, setError] = useState<string | undefined>(undefined);
	const normalized = normalizeRegistrationNumber(registrationNumber);
	const showError = error !== undefined;
	return (
		<form
			className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm"
			onSubmit={(event) => {
				event.preventDefault();
			}}
		>
			<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
				<label className="min-w-0 flex-1 space-y-1.5">
					<span className="block text-sm font-medium text-[var(--text-muted)]">
						Open custody history by registration
					</span>
					<input
						value={registrationNumber}
						onChange={(event) => {
							const value = event.target.value;
							setRegistrationNumber(value);
							setError(
								value.trim().length > 0 &&
									normalizeRegistrationNumber(value) === null
									? `${REGISTRATION_NUMBER_VALIDATION_MESSAGE}.`
									: undefined,
							);
						}}
						placeholder="Enter registration number"
						autoComplete="off"
						aria-invalid={showError}
						className="min-h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input)] px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] shadow-sm outline-none transition focus:border-sky-500/50 focus:ring-4 focus:ring-sky-500/10 dark:focus:border-sky-400/60"
					/>
					{showError && (
						<span
							role="alert"
							className="block text-xs font-medium text-rose-600 dark:text-rose-400"
						>
							{error}
						</span>
					)}
				</label>
				<Link
					to={
						normalized
							? `/vehicles/history?registrationNumber=${encodeURIComponent(normalized)}`
							: '/vehicles/history'
					}
					aria-disabled={normalized === null}
					onClick={(event) => {
						if (normalized === null) event.preventDefault();
					}}
					className={`inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-500/20 ${normalized ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-lg shadow-sky-500/15 hover:bg-[var(--accent-hover)]' : 'cursor-not-allowed border border-[var(--border)] bg-[var(--surface-solid)] text-[var(--text-subtle)] opacity-60'}`}
				>
					View history
				</Link>
			</div>
			<p className="mt-2 text-xs leading-5 text-[var(--text-subtle)]">
				Admin/Operations only. Use a vehicle registration number when the QR code is
				unavailable.
			</p>
		</form>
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
