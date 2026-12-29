import { EMPLOYEE_ROLE_LABELS, type Employee, type LocationListItem } from '@vcm/shared/contracts';
import { QRCodeSVG } from 'qrcode.react';
import { useRef, useState } from 'react';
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
		<div className="space-y-5">
			<div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] p-6 shadow-[0_16px_60px_rgba(15,23,42,0.06)] sm:p-8 dark:shadow-[0_16px_60px_rgba(0,0,0,0.3)]">
				<ProfileQrCode employee={employee} />
			</div>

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

				<div className="p-6 sm:p-8">
					<h3 className="text-sm font-semibold tracking-wide text-[var(--text-muted)] uppercase">
						Profile information
					</h3>
					<dl className="mt-5 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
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

const PROFILE_QR_SIZE = 200;
const PROFILE_QR_DOWNLOAD_SIZE = 1024;

function ProfileQrCode({ employee }: { employee: Employee }) {
	const qrContainerRef = useRef<HTMLDivElement>(null);
	const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
	const fileName = `${employee.employeeCode}-qr.png`;

	// Serialize the inline SVG onto a white canvas so the downloaded QR keeps
	// its quiet zone and scans reliably from printed or shared files.
	function handleDownloadPng() {
		const svg = qrContainerRef.current?.querySelector('svg');
		if (!svg) return;
		const xml = new XMLSerializer().serializeToString(svg);
		const svgUrl = URL.createObjectURL(
			new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }),
		);
		const image = new Image();
		image.onload = () => {
			const canvas = document.createElement('canvas');
			canvas.width = PROFILE_QR_DOWNLOAD_SIZE;
			canvas.height = PROFILE_QR_DOWNLOAD_SIZE;
			const context = canvas.getContext('2d');
			if (context !== null) {
				context.fillStyle = '#ffffff';
				context.fillRect(0, 0, PROFILE_QR_DOWNLOAD_SIZE, PROFILE_QR_DOWNLOAD_SIZE);
				context.drawImage(image, 0, 0, PROFILE_QR_DOWNLOAD_SIZE, PROFILE_QR_DOWNLOAD_SIZE);
				canvas.toBlob((blob) => {
					URL.revokeObjectURL(svgUrl);
					if (blob === null) return;
					const pngUrl = URL.createObjectURL(blob);
					const link = document.createElement('a');
					link.href = pngUrl;
					link.download = fileName;
					link.click();
					URL.revokeObjectURL(pngUrl);
				}, 'image/png');
			} else {
				URL.revokeObjectURL(svgUrl);
			}
		};
		image.src = svgUrl;
	}

	async function handleCopyId() {
		if (navigator.clipboard === undefined) {
			setCopyState('failed');
			return;
		}
		try {
			await navigator.clipboard.writeText(employee.id);
			setCopyState('copied');
		} catch {
			setCopyState('failed');
		}
	}

	return (
		<section
			aria-labelledby="profile-qr-heading"
			className="mx-auto w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-soft)] p-5 text-center sm:p-6"
		>
			<p
				id="profile-qr-heading"
				className="text-xs font-semibold tracking-[0.18em] text-[var(--text-subtle)] uppercase"
			>
				Your QR code
			</p>
			<p className="mt-1 text-xs leading-5 text-[var(--text-subtle)]">
				Show or scan this during custody handoffs.
			</p>

			<div
				ref={qrContainerRef}
				className="mx-auto mt-4 flex w-fit items-center justify-center rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[var(--border)]"
			>
				<QRCodeSVG
					value={employee.id}
					size={PROFILE_QR_SIZE}
					fgColor="#0f172a"
					bgColor="#ffffff"
					level="M"
					role="img"
					aria-label={`QR code for ${employee.name}`}
				/>
			</div>

			<p className="mt-3 font-mono text-[11px] break-all text-[var(--text-subtle)] select-all">
				{employee.id}
			</p>

			<div className="mt-4 flex flex-col gap-2 sm:flex-row">
				<button
					type="button"
					onClick={handleDownloadPng}
					className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
				>
					Download PNG
				</button>
				<button
					type="button"
					onClick={() => {
						handleCopyId().catch(() => undefined);
					}}
					className="inline-flex min-h-10 flex-1 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
				>
					{copyState === 'copied' ? 'Copied' : 'Copy ID'}
				</button>
			</div>
			{copyState === 'failed' && (
				<p role="alert" className="mt-2 text-xs text-[var(--danger-text)]">
					Copying failed in this browser. Select the ID above to copy it manually.
				</p>
			)}
		</section>
	);
}

function ProfileSkeleton() {
	return (
		<div aria-hidden="true" className="space-y-5">
			<div className="rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] p-6 sm:p-8">
				<div className="mx-auto flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--bg-soft)] p-6">
					<div className="h-3 w-24 animate-pulse rounded bg-[var(--border)]" />
					<div className="h-[232px] w-[232px] animate-pulse rounded-2xl bg-[var(--border)]" />
					<div className="h-9 w-full animate-pulse rounded-xl bg-[var(--border)]" />
				</div>
			</div>
			<div className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)]">
				<div className="flex items-center gap-5 border-b border-[var(--border)] bg-[var(--bg-soft)] p-6 sm:p-8">
					<div className="h-16 w-16 animate-pulse rounded-2xl bg-[var(--border)]" />
					<div className="flex-1 space-y-3">
						<div className="h-3 w-24 animate-pulse rounded bg-[var(--border)]" />
						<div className="h-7 w-52 animate-pulse rounded bg-[var(--border)]" />
					</div>
				</div>
				<div className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
					{['email', 'phone', 'location', 'since'].map((key) => (
						<div key={key} className="space-y-2">
							<div className="h-3 w-20 animate-pulse rounded bg-[var(--border)]" />
							<div className="h-4 w-44 animate-pulse rounded bg-[var(--border)]" />
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
