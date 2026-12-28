import {
	canCreateEmployees,
	canGenerateQrCodes,
	EMPLOYEE_FORM_LIMITS,
	type Employee,
	type LocationListItem,
	normalizeEmployeeFilters,
} from '@vcm/shared/contracts';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { useLocations } from '@/features/locations/hooks/use-locations.ts';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service.ts';
import { QrCodeDialog } from '@/features/qr/components/qr-code-dialog.tsx';
import { useEmployees } from '../hooks/use-employees.ts';
import { getEmployeeListErrorMessage } from '../services/employee.service.ts';
import { CreateEmployeeDialog } from './create-employee-dialog.tsx';
import { RoleBadge } from './role-badge.tsx';

const SEARCH_DEBOUNCE_MS = 300;
const SEARCH_INPUT_ID_PREFIX = 'employee-search';
const LOCATION_FILTER_ID_PREFIX = 'employee-location-filter';
const SKELETON_KEYS = ['one', 'two', 'three', 'four', 'five'];

function getLocationLabel(
	employee: Employee,
	locationMap: ReadonlyMap<string, LocationListItem>,
	locationsState: { isLoading: boolean; isError: boolean },
): string {
	if (employee.locationId === null) {
		return 'Not assigned';
	}
	const location = locationMap.get(employee.locationId);
	if (location !== undefined) {
		return `${location.name} (${location.code})`;
	}
	if (locationsState.isLoading) {
		return 'Loading location…';
	}
	if (locationsState.isError) {
		return 'Location unavailable';
	}
	return 'Unknown location';
}

export function EmployeeDirectory() {
	const session = useAuthSession();
	const [searchParams, setSearchParams] = useSearchParams();
	const [searchInput, setSearchInput] = useState(() => searchParams.get('search') ?? '');
	const [debouncedSearch, setDebouncedSearch] = useState(() =>
		(searchParams.get('search') ?? '').trim(),
	);
	const [locationCode, setLocationCode] = useState(() => searchParams.get('locationCode') ?? '');
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [qrEmployee, setQrEmployee] = useState<Employee | undefined>(undefined);
	const [createdNotice, setCreatedNotice] = useState<string | undefined>(undefined);
	const searchId = `${useId()}-${SEARCH_INPUT_ID_PREFIX}`;
	const locationFilterId = `${useId()}-${LOCATION_FILTER_ID_PREFIX}`;
	const searchInputRef = useRef<HTMLInputElement>(null);

	const filters = normalizeEmployeeFilters({ search: debouncedSearch, locationCode });
	const hasActiveFilters = filters.search !== undefined || filters.locationCode !== undefined;
	const serializedFilters = useMemo(() => {
		const params = new URLSearchParams();
		if (filters.search !== undefined) {
			params.set('search', filters.search);
		}
		if (filters.locationCode !== undefined) {
			params.set('locationCode', filters.locationCode);
		}
		return params.toString();
	}, [filters.search, filters.locationCode]);
	const urlKey = searchParams.toString();
	const lastUrlKeyRef = useRef(urlKey);

	// Apply back/forward navigation to the inputs while ignoring URL writes made
	// by this component itself.
	useEffect(() => {
		if (urlKey === lastUrlKeyRef.current) {
			return;
		}
		lastUrlKeyRef.current = urlKey;
		const nextParams = new URLSearchParams(urlKey);
		const nextSearch = nextParams.get('search') ?? '';
		setSearchInput(nextSearch);
		setDebouncedSearch(nextSearch.trim());
		setLocationCode(nextParams.get('locationCode') ?? '');
	}, [urlKey]);

	useEffect(() => {
		if (serializedFilters === lastUrlKeyRef.current) {
			return;
		}
		lastUrlKeyRef.current = serializedFilters;
		setSearchParams(new URLSearchParams(serializedFilters), { replace: true });
	}, [serializedFilters, setSearchParams]);

	// Debounce typing before it changes the query and the URL.
	useEffect(() => {
		const timer = setTimeout(() => {
			setDebouncedSearch(searchInput.trim());
		}, SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const employeesQuery = useEmployees(filters);
	const locationsQuery = useLocations();
	const employee = session.employee;
	const canCreate = employee !== null && canCreateEmployees(employee.role);
	const canGenerateQr = employee !== null && canGenerateQrCodes(employee.role);

	const locationMap = useMemo(
		() =>
			new Map(
				(locationsQuery.data?.locations ?? []).map((location) => [location.id, location]),
			),
		[locationsQuery.data],
	);

	function handleSearchChange(value: string) {
		setSearchInput(value);
		setCreatedNotice(undefined);
	}

	function handleClearFilters() {
		setSearchInput('');
		setDebouncedSearch('');
		setLocationCode('');
		searchInputRef.current?.focus();
	}

	function handleCreated(created: Employee) {
		setIsCreateOpen(false);
		setCreatedNotice(`Created ${created.name} (${created.employeeCode}).`);
	}

	const employees = employeesQuery.data?.employees ?? [];
	const total = employeesQuery.data?.total ?? 0;

	return (
		<section aria-labelledby="employees-heading" className="space-y-5">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
						People
					</p>
					<h1
						id="employees-heading"
						className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl"
					>
						Employees
					</h1>
					<p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-subtle)]">
						Search and browse everyone working across VCM operations.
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
						Add employee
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

			<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm">
				<div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,260px)_auto] sm:items-end">
					<div className="space-y-1.5">
						<label
							htmlFor={searchId}
							className="block text-sm font-medium text-[var(--text-muted)]"
						>
							Search
						</label>
						<input
							ref={searchInputRef}
							id={searchId}
							type="search"
							value={searchInput}
							onChange={(event) => handleSearchChange(event.target.value)}
							maxLength={EMPLOYEE_FORM_LIMITS.searchMaxLength}
							placeholder="Search by name or email"
							autoComplete="off"
							className="min-h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input)] px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] shadow-sm outline-none transition focus:border-sky-500/50 focus:ring-4 focus:ring-sky-500/10 dark:focus:border-sky-400/60"
						/>
					</div>

					<div className="space-y-1.5">
						<label
							htmlFor={locationFilterId}
							className="block text-sm font-medium text-[var(--text-muted)]"
						>
							Location
						</label>
						<select
							id={locationFilterId}
							value={locationCode}
							onChange={(event) => {
								setLocationCode(event.target.value);
								setCreatedNotice(undefined);
							}}
							disabled={locationsQuery.isLoading || locationsQuery.isError}
							className="min-h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input)] px-3.5 text-sm text-[var(--text)] shadow-sm outline-none transition focus:border-sky-500/50 focus:ring-4 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:focus:border-sky-400/60"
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
									{location.isActive ? '' : ' — Inactive'}
								</option>
							))}
						</select>
					</div>

					<button
						type="button"
						onClick={handleClearFilters}
						disabled={!hasActiveFilters}
						className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
					>
						Clear filters
					</button>
				</div>

				{locationsQuery.isError && locationsQuery.data === undefined && (
					<div
						role="alert"
						className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-sm text-[var(--danger-text)]"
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
				)}
			</div>

			<div className="flex flex-wrap items-center justify-between gap-2">
				<p role="status" aria-live="polite" className="text-sm text-[var(--text-muted)]">
					{employeesQuery.isLoading
						? 'Loading employees…'
						: `${total} ${total === 1 ? 'employee' : 'employees'}`}
					{employeesQuery.isFetching && !employeesQuery.isLoading ? ' · Updating…' : ''}
				</p>
			</div>

			{employeesQuery.isError && employeesQuery.data !== undefined && (
				<div
					role="alert"
					className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm text-[var(--danger-text)]"
				>
					<span>{getEmployeeListErrorMessage(employeesQuery.error)}</span>
					<button
						type="button"
						onClick={() => {
							employeesQuery.refetch().catch(() => undefined);
						}}
						className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
					>
						Retry
					</button>
				</div>
			)}

			{employeesQuery.isLoading ? (
				<DirectorySkeleton />
			) : employeesQuery.isError && employeesQuery.data === undefined ? (
				<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						Employees could not be loaded
					</h2>
					<p role="alert" className="mt-2 text-sm text-[var(--text-muted)]">
						{getEmployeeListErrorMessage(employeesQuery.error)}
					</p>
					<button
						type="button"
						onClick={() => {
							employeesQuery.refetch().catch(() => undefined);
						}}
						className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						Try again
					</button>
				</div>
			) : employees.length === 0 ? (
				<div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						{hasActiveFilters ? 'No employees match your filters' : 'No employees yet'}
					</h2>
					<p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
						{hasActiveFilters
							? 'Try a different name, email, or location.'
							: canCreate
								? 'Create the first employee to get started.'
								: 'Employees will appear here once they are added.'}
					</p>
					{hasActiveFilters && (
						<button
							type="button"
							onClick={handleClearFilters}
							className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
						>
							Clear filters
						</button>
					)}
				</div>
			) : (
				<>
					<div className="hidden overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-sm md:block">
						<table className="w-full border-collapse text-left text-sm">
							<thead className="bg-[var(--bg-soft)] text-xs tracking-wider text-[var(--text-subtle)] uppercase">
								<tr>
									<th scope="col" className="px-5 py-3 font-semibold">
										Employee
									</th>
									<th scope="col" className="px-5 py-3 font-semibold">
										Role
									</th>
									<th scope="col" className="px-5 py-3 font-semibold">
										Contact
									</th>
									<th scope="col" className="px-5 py-3 font-semibold">
										Location
									</th>
									<th scope="col" className="px-5 py-3 font-semibold">
										Status
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border)]">
								{employees.map((item) => (
									<tr
										key={item.id}
										className={`align-top ${canGenerateQr ? 'cursor-pointer transition hover:bg-[var(--bg-soft)]/70' : ''}`}
										onClick={
											canGenerateQr ? () => setQrEmployee(item) : undefined
										}
										onKeyDown={
											canGenerateQr
												? (e) => {
														if (e.key === 'Enter' || e.key === ' ') {
															e.preventDefault();
															setQrEmployee(item);
														}
													}
												: undefined
										}
										tabIndex={canGenerateQr ? 0 : undefined}
										aria-label={
											canGenerateQr
												? `Generate QR code for ${item.name}`
												: undefined
										}
									>
										<td className="px-5 py-4">
											<p className="font-semibold text-[var(--text)]">
												{item.name}
											</p>
											<p className="mt-0.5 font-mono text-xs text-[var(--text-subtle)]">
												{item.employeeCode}
											</p>
											{canGenerateQr && (
												<p className="mt-1 text-xs font-medium text-sky-700 dark:text-sky-300">
													Generate QR code
												</p>
											)}
										</td>
										<td className="px-5 py-4">
											<RoleBadge role={item.role} />
										</td>
										<td className="max-w-[260px] px-5 py-4">
											<p className="break-words text-[var(--text-muted)]">
												{item.email}
											</p>
											<p className="mt-0.5 text-xs text-[var(--text-subtle)]">
												{item.phone ?? 'No phone'}
											</p>
										</td>
										<td className="max-w-[240px] px-5 py-4 text-[var(--text-muted)]">
											{getLocationLabel(item, locationMap, {
												isLoading: locationsQuery.isLoading,
												isError: locationsQuery.isError,
											})}
										</td>
										<td className="px-5 py-4">
											<span
												className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
													item.isActive
														? 'bg-[var(--success-bg)] text-[var(--success-text)]'
														: 'bg-[var(--bg-soft)] text-[var(--text-subtle)]'
												}`}
											>
												<span
													aria-hidden="true"
													className={`h-1.5 w-1.5 rounded-full ${
														item.isActive
															? 'bg-emerald-500'
															: 'bg-slate-400'
													}`}
												/>
												{item.isActive ? 'Active' : 'Inactive'}
											</span>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>

					<ul className="space-y-3 md:hidden">
						{employees.map((item) => {
							const card = (
								<>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0">
											<p className="font-semibold text-[var(--text)]">
												{item.name}
											</p>
											<p className="mt-0.5 font-mono text-xs text-[var(--text-subtle)]">
												{item.employeeCode}
											</p>
										</div>
										<RoleBadge role={item.role} />
									</div>
									<div className="mt-3 space-y-1 text-sm">
										<p className="break-words text-[var(--text-muted)]">
											{item.email}
										</p>
										<p className="text-[var(--text-subtle)]">
											{item.phone ?? 'No phone'}
										</p>
										<p className="text-[var(--text-subtle)]">
											{getLocationLabel(item, locationMap, {
												isLoading: locationsQuery.isLoading,
												isError: locationsQuery.isError,
											})}
										</p>
									</div>
									<div className="mt-3 border-t border-[var(--border)] pt-3">
										<span
											className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
												item.isActive
													? 'bg-[var(--success-bg)] text-[var(--success-text)]'
													: 'bg-[var(--bg-soft)] text-[var(--text-subtle)]'
											}`}
										>
											<span
												aria-hidden="true"
												className={`h-1.5 w-1.5 rounded-full ${item.isActive ? 'bg-emerald-500' : 'bg-slate-400'}`}
											/>
											{item.isActive ? 'Active' : 'Inactive'}
										</span>
									</div>
									{canGenerateQr && (
										<p className="mt-3 text-sm font-medium text-sky-700 dark:text-sky-300">
											Generate QR code
										</p>
									)}
								</>
							);
							return canGenerateQr ? (
								<li key={item.id}>
									<button
										type="button"
										onClick={() => setQrEmployee(item)}
										aria-label={`Generate QR code for ${item.name}`}
										className="w-full rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 text-left shadow-sm transition hover:bg-[var(--bg-soft)]/70 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
									>
										{card}
									</button>
								</li>
							) : (
								<li
									key={item.id}
									className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm"
								>
									{card}
								</li>
							);
						})}
					</ul>
				</>
			)}

			{qrEmployee !== undefined && (
				<QrCodeDialog
					target={{ kind: 'employee', employeeId: qrEmployee.id }}
					title={qrEmployee.name}
					subtitle="Print or scan this code to identify the employee during custody handover."
					fileName={`${qrEmployee.employeeCode}-qr.png`}
					details={[
						{ label: 'Name', value: qrEmployee.name },
						{ label: 'Employee code', value: qrEmployee.employeeCode, mono: true },
						{ label: 'Role', value: qrEmployee.role.replace(/_/g, ' ') },
					]}
					onClose={() => setQrEmployee(undefined)}
				/>
			)}

			{isCreateOpen && (
				<CreateEmployeeDialog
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
					onCreated={handleCreated}
				/>
			)}
		</section>
	);
}

function DirectorySkeleton() {
	return (
		<div className="space-y-3" aria-hidden="true">
			{SKELETON_KEYS.map((key) => (
				<div
					key={key}
					className="h-20 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)]"
				/>
			))}
		</div>
	);
}
