import { VEHICLE_STATUS_LABELS, type VehicleListItem } from '@vcm/shared/contracts';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useId, useRef, useState } from 'react';
import { useVehicleQrCode } from '../hooks/use-vehicle-qr.ts';
import { getVehicleQrErrorMessage } from '../services/vehicle.service.ts';

interface VehicleQrDialogProps {
	vehicle: VehicleListItem;
	onClose: () => void;
}

const QR_SIZE = 232;
const DOWNLOAD_SIZE = 1024;

function getVehicleName(vehicle: VehicleListItem): string {
	const parts = [vehicle.brand, vehicle.model, vehicle.variant].filter(
		(part): part is string => typeof part === 'string' && part.trim().length > 0,
	);
	return parts.length > 0 ? parts.join(' ') : vehicle.vehicleCode;
}

/**
 * ADMIN/OM-only dialog that fetches the vehicle UUID from
 * GET /vehicles/:id/qr and renders it as a printable QR code. The payload is
 * the plain vehicle ID, matching what custody scanners expect.
 */
export function VehicleQrDialog({ vehicle, onClose }: VehicleQrDialogProps) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const qrContainerRef = useRef<HTMLDivElement>(null);
	const formId = useId();
	const titleId = `${formId}-title`;
	const descriptionId = `${formId}-description`;
	const qrQuery = useVehicleQrCode(vehicle.id);
	const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
	const qrCode = qrQuery.data?.qrCode;

	useEffect(() => {
		const dialog = dialogRef.current;
		if (dialog !== null && !dialog.open) {
			dialog.showModal();
		}
	}, []);

	function handleDownloadPng() {
		const svg = qrContainerRef.current?.querySelector('svg');
		if (!svg || !qrCode) {
			return;
		}
		const xml = new XMLSerializer().serializeToString(svg);
		const svgUrl = URL.createObjectURL(
			new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }),
		);
		const image = new Image();
		image.onload = () => {
			const canvas = document.createElement('canvas');
			canvas.width = DOWNLOAD_SIZE;
			canvas.height = DOWNLOAD_SIZE;
			const context = canvas.getContext('2d');
			if (context !== null) {
				context.fillStyle = '#ffffff';
				context.fillRect(0, 0, DOWNLOAD_SIZE, DOWNLOAD_SIZE);
				context.drawImage(image, 0, 0, DOWNLOAD_SIZE, DOWNLOAD_SIZE);
				canvas.toBlob((blob) => {
					URL.revokeObjectURL(svgUrl);
					if (blob === null) {
						return;
					}
					const pngUrl = URL.createObjectURL(blob);
					const link = document.createElement('a');
					link.href = pngUrl;
					link.download = `${vehicle.vehicleCode}-qr.png`;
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
		if (!qrCode || navigator.clipboard === undefined) {
			setCopyState('failed');
			return;
		}
		try {
			await navigator.clipboard.writeText(qrCode);
			setCopyState('copied');
		} catch {
			setCopyState('failed');
		}
	}

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			aria-describedby={descriptionId}
			onCancel={(event) => {
				event.preventDefault();
				onClose();
			}}
			onMouseDown={(event) => {
				if (event.target === event.currentTarget) {
					onClose();
				}
			}}
			className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] p-0 text-[var(--text)] shadow-[0_24px_100px_rgba(15,23,42,0.28)] backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm dark:shadow-[0_24px_100px_rgba(0,0,0,0.65)]"
		>
			<div className="p-5 sm:p-7">
				<div className="flex items-start justify-between gap-4">
					<div>
						<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
							Fleet
						</p>
						<h2 id={titleId} className="mt-1.5 text-2xl font-semibold tracking-tight">
							Vehicle QR code
						</h2>
						<p id={descriptionId} className="mt-1.5 text-sm leading-6 text-[var(--text-subtle)]">
							Print this code and stick it on the vehicle. Scanning it starts the
							verified custody flow for this vehicle.
						</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						aria-label="Close vehicle QR code"
						className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-lg text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						×
					</button>
				</div>

				<div className="mt-6 space-y-5">
					{qrQuery.isLoading ? (
						<div
							role="status"
							className="flex min-h-56 items-center justify-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-soft)] px-4 py-8 text-sm text-[var(--text-muted)]"
						>
							<span
								aria-hidden="true"
								className="h-5 w-5 animate-spin rounded-full border-2 border-sky-500/20 border-t-sky-500"
							/>
							Generating QR code…
						</div>
					) : qrQuery.isError || qrCode === undefined ? (
						<div className="space-y-3">
							<p
								role="alert"
								className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm leading-5 text-[var(--danger-text)]"
							>
								{getVehicleQrErrorMessage(qrQuery.error)}
							</p>
							<button
								type="button"
								onClick={() => {
									qrQuery.refetch().catch(() => undefined);
								}}
								className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
							>
								Try again
							</button>
						</div>
					) : (
						<>
							<div className="flex flex-col items-center gap-4">
								<div
									ref={qrContainerRef}
									className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[var(--border)]"
								>
									<QRCodeSVG
										value={qrCode}
										size={QR_SIZE}
										fgColor="#0f172a"
										bgColor="#ffffff"
										role="img"
										aria-label={`QR code for ${getVehicleName(vehicle)} (${vehicle.vehicleCode})`}
									/>
								</div>
								<dl className="w-full space-y-2 text-sm">
									<DetailRow label="Vehicle" value={getVehicleName(vehicle)} />
									<DetailRow label="Code" value={vehicle.vehicleCode} mono />
									<DetailRow
										label="Status"
										value={VEHICLE_STATUS_LABELS[vehicle.status]}
									/>
									<DetailRow label="Chassis" value={vehicle.chassisNumber} mono />
								</dl>
								<p className="w-full text-center font-mono text-[11px] break-all text-[var(--text-subtle)]">
									{qrCode}
								</p>
							</div>

							<div className="flex flex-col gap-2 sm:flex-row">
								<button
									type="button"
									onClick={handleDownloadPng}
									className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
								>
									Download PNG
								</button>
								<button
									type="button"
									onClick={() => {
										handleCopyId().catch(() => undefined);
									}}
									className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
								>
									{copyState === 'copied' ? 'Copied' : 'Copy vehicle ID'}
								</button>
							</div>
							{copyState === 'failed' && (
								<p role="alert" className="text-sm text-[var(--danger-text)]">
									Copying failed in this browser. Long-press or select the ID above
									to copy it manually.
								</p>
							)}
						</>
					)}
				</div>
			</div>
		</dialog>
	);
}

function DetailRow({
	label,
	value,
	mono = false,
}: {
	label: string;
	value: string;
	mono?: boolean;
}) {
	return (
		<div className="flex items-baseline justify-between gap-4 border-b border-[var(--border)] pb-2 last:border-b-0 last:pb-0">
			<dt className="text-xs font-semibold tracking-wider text-[var(--text-subtle)] uppercase">
				{label}
			</dt>
			<dd
				className={`text-right font-medium text-[var(--text)] ${mono ? 'font-mono text-xs' : 'text-sm'}`}
			>
				{value}
			</dd>
		</div>
	);
}
