import { EMPLOYEE_ROLE_LABELS, type Employee, type LocationListItem } from '@vcm/shared/contracts';
import { QRCodeSVG } from 'qrcode.react';
import { RoleBadge } from '@/features/employees/components/role-badge.tsx';
import { getProfileErrorMessage } from '@/features/employees/services/employee.service.ts';
import { useLocations } from '@/features/locations/hooks/use-locations.ts';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service.ts';
import { useCurrentEmployee } from '../hooks/use-current-employee.ts';

const WHITESPACE_PATTERN = /\s+/;

function getInitials(name: string): string {
	const parts = name.trim().split(WHITESPACE_PATTERN).filter(Boolean);
	if (parts.length === 0) {
		return '?';
	}
	const first = parts[0]?.charAt(0) ?? '';
	const last = parts.length > 1 ? (parts.at(-1)?.charAt(0) ?? '') : '';
	return `${first}${last}`.toUpperCase();
}

function formatDate(value: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return value;
	}
	return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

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

export function ProfileCard() {
	const profileQuery = useCurrentEmployee();
	const locationsQuery = useLocations();
	const locationMap = new Map(
		(locationsQuery.data?.locations ?? []).map((location) => [location.id, location]),
	);

	if (profileQuery.isLoading) {
		return <ProfileSkeleton />;
	}

	if (profileQuery.isError && profileQuery.data === undefined) {
		return (
			<div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
				<h2 className="text-base font-semibold text-[var(--text)]">
					Your profile could not be loaded
				</h2>
				<p role="alert" className="mt-2 text-sm text-[var(--text-muted)]">
					{getProfileErrorMessage(profileQuery.error)}
				</p>
				<button
					type="button"
					onClick={() => {
						profileQuery.refetch().catch(() => undefined);
					}}
					className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
				>
					Try again
				</button>
			</div>
		);
	}

	const employee = profileQuery.data;
	if (employee === undefined) {
		return null;
	}

	return (
		<div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] shadow-[0_16px_60px_rgba(15,23,42,0.06)] dark:shadow-[0_16px_60px_rgba(0,0,0,0.3)]">
			<div className="flex flex-col gap-4 border-b border-[var(--border)] bg-[var(--bg-soft)] p-6 sm:flex-row sm:items-center sm:gap-5 sm:p-8">
				<div
					aria-hidden="true"
					className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent)] text-xl font-bold text-[var(--accent-text)] shadow-lg shadow-sky-500/15"
				>
					{getInitials(employee.name)}
				</div>
				<div className="min-w-0">
					<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
						{EMPLOYEE_ROLE_LABELS[employee.role]}
					</p>
					<h2 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--text)] sm:text-3xl">
						{employee.name}
					</h2>
					<div className="mt-3 flex flex-wrap items-center gap-2">
						<span className="font-mono text-xs text-[var(--text-subtle)]">
							{employee.employeeCode}
						</span>
						<RoleBadge role={employee.role} />
						<span
							className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
								employee.isActive
									? 'bg-[var(--success-bg)] text-[var(--success-text)]'
									: 'bg-[var(--bg-soft)] text-[var(--text-subtle)]'
							}`}
						>
							<span
								aria-hidden="true"
								className={`h-1.5 w-1.5 rounded-full ${
									employee.isActive ? 'bg-emerald-500' : 'bg-slate-400'
								}`}
							/>
							{employee.isActive ? 'Active' : 'Inactive'}
						</span>
					</div>
				</div>
			</div>

			<div className="grid gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
				<dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
					<ProfileField label="Email" value={employee.email} breakWords />
					<ProfileField label="Phone" value={employee.phone ?? 'Not provided'} />
					<ProfileField
						label="Primary location"
						value={getLocationLabel(employee, locationMap, {
							isLoading: locationsQuery.isLoading,
							isError: locationsQuery.isError,
						})}
						breakWords
					/>
					<ProfileField label="Member since" value={formatDate(employee.createdAt)} />
				</dl>
				<ProfileQrCode employee={employee} />
			</div>

			{locationsQuery.isError && locationsQuery.data === undefined && (
				<div
					role="alert"
					className="mx-6 mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-sm text-[var(--danger-text)] sm:mx-8 sm:mb-8"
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

			<div className="border-t border-[var(--border)] bg-[var(--bg-soft)] px-6 py-4 text-xs leading-5 text-[var(--text-subtle)] sm:px-8">
				Profile details are managed by an administrator. Contact your admin if anything
				needs to change.
			</div>
		</div>
	);
}

function ProfileField({
	label,
	value,
	breakWords = false,
}: {
	label: string;
	value: string;
	breakWords?: boolean;
}) {
	return (
		<div>
			<dt className="text-xs font-semibold tracking-wider text-[var(--text-subtle)] uppercase">
				{label}
			</dt>
			<dd
				className={`mt-1.5 text-sm font-medium text-[var(--text)] ${
					breakWords ? 'break-words' : ''
				}`}
			>
				{value}
			</dd>
		</div>
	);
}

function ProfileQrCode({ employee }: { employee: Employee }) {
	return (
		<div className="w-full max-w-[16rem] rounded-2xl border border-[var(--border)] bg-[var(--bg-soft)] p-4 sm:p-5 lg:justify-self-end">
			<p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-subtle)] uppercase">
				Your QR code
			</p>
			<p className="mt-1 text-xs leading-5 text-[var(--text-subtle)]">
				Use this for custody handoffs.
			</p>

			<div className="mt-4 flex min-h-[180px] items-center justify-center rounded-xl bg-white p-3 shadow-sm ring-1 ring-[var(--border)]">
				<QRCodeSVG
					value={employee.id}
					size={156}
					fgColor="#0f172a"
					bgColor="#ffffff"
					role="img"
					aria-label={`QR code for ${employee.name}`}
				/>
			</div>

			<p className="mt-3 text-center font-mono text-[11px] break-all text-[var(--text-subtle)]">
				{employee.id}
			</p>
		</div>
	);
}

function ProfileSkeleton() {
	return (
		<div
			aria-hidden="true"
			className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)]"
		>
			<div className="flex items-center gap-5 border-b border-[var(--border)] bg-[var(--bg-soft)] p-6 sm:p-8">
				<div className="h-16 w-16 animate-pulse rounded-2xl bg-[var(--border)]" />
				<div className="flex-1 space-y-3">
					<div className="h-3 w-24 animate-pulse rounded bg-[var(--border)]" />
					<div className="h-7 w-52 animate-pulse rounded bg-[var(--border)]" />
				</div>
			</div>
			<div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8">
				{['email', 'phone', 'location', 'since'].map((key) => (
					<div key={key} className="space-y-2">
						<div className="h-3 w-20 animate-pulse rounded bg-[var(--border)]" />
						<div className="h-4 w-44 animate-pulse rounded bg-[var(--border)]" />
					</div>
				))}
			</div>
		</div>
	);
}
