import { normalizeScannedId } from '@vcm/shared/contracts';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
	custodyInputClass,
	custodyLabelClass,
	custodySecondaryButtonClass,
} from './custody-ui.tsx';

interface DetectedBarcode {
	rawValue: string;
}

interface BarcodeDetectorInstance {
	detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]>;
}

type BarcodeDetectorConstructor = new (options?: { formats?: string[] }) => BarcodeDetectorInstance;

interface QrScannerFieldProps {
	label: string;
	value: string;
	onChange: (value: string) => void;
	error?: string;
	hint?: string;
	placeholder?: string;
	disabled?: boolean;
	scanButtonLabel?: string;
}

const SCAN_POLL_INTERVAL_MS = 300;

/**
 * QR entry for custody steps: a camera scanner (getUserMedia + the native
 * BarcodeDetector where available) with a manual/paste fallback that is
 * always available for unsupported browsers and denied permissions.
 * Scanning stops on the first detection and a lock ref prevents duplicates.
 */
export function QrScannerField({
	label,
	value,
	onChange,
	error,
	hint,
	placeholder,
	disabled = false,
	scanButtonLabel = 'Scan QR',
}: QrScannerFieldProps) {
	const formId = useId();
	const inputId = `${formId}-input`;
	const hintId = `${formId}-hint`;
	const errorId = `${formId}-error`;
	const manualInputRef = useRef<HTMLInputElement>(null);
	const videoRef = useRef<HTMLVideoElement>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const detectorRef = useRef<BarcodeDetectorInstance | null>(null);
	const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
	const scannedRef = useRef(false);
	const [isScanning, setIsScanning] = useState(false);
	const [isStarting, setIsStarting] = useState(false);
	const [cameraError, setCameraError] = useState<string | undefined>(undefined);
	const effectiveError = error ?? cameraError;

	const stopCamera = useCallback(() => {
		if (pollTimerRef.current !== null) {
			clearInterval(pollTimerRef.current);
			pollTimerRef.current = null;
		}
		for (const track of streamRef.current?.getTracks() ?? []) {
			track.stop();
		}
		streamRef.current = null;
		detectorRef.current = null;
		if (videoRef.current !== null) {
			videoRef.current.srcObject = null;
		}
		setIsScanning(false);
		setIsStarting(false);
	}, []);

	useEffect(() => stopCamera, [stopCamera]);

	async function startScan() {
		if (disabled || isScanning || isStarting) {
			return;
		}
		setCameraError(undefined);
		scannedRef.current = false;

		const Detector = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorConstructor })
			.BarcodeDetector;
		if (navigator.mediaDevices?.getUserMedia === undefined || Detector === undefined) {
			setCameraError(
				'QR camera scanning is not supported in this browser. Paste or type the ID instead.',
			);
			manualInputRef.current?.focus();
			return;
		}

		setIsStarting(true);
		setIsScanning(true);
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: { ideal: 'environment' } },
				audio: false,
			});
			streamRef.current = stream;
			const video = videoRef.current;
			if (video !== null) {
				video.srcObject = stream;
				await video.play().catch(() => undefined);
			}
			detectorRef.current = new Detector({ formats: ['qr_code'] });
			setIsStarting(false);

			pollTimerRef.current = globalThis.setInterval(() => {
				const detector = detectorRef.current;
				const currentVideo = videoRef.current;
				if (detector === null || currentVideo === null || scannedRef.current) {
					return;
				}
				detector
					.detect(currentVideo)
					.then((results) => {
						const rawValue = results[0]?.rawValue;
						if (rawValue === undefined || scannedRef.current) {
							return;
						}
						scannedRef.current = true;
						stopCamera();
						const scannedId = normalizeScannedId(rawValue);
						if (scannedId !== null) {
							setCameraError(undefined);
							onChange(scannedId);
						} else {
							setCameraError(
								'The scanned code is not a valid ID for this step. Try scanning again or type the ID manually.',
							);
						}
					})
					.catch(() => undefined);
			}, SCAN_POLL_INTERVAL_MS);
		} catch {
			stopCamera();
			setCameraError(
				'Camera access was denied or unavailable. Paste or type the ID instead.',
			);
			manualInputRef.current?.focus();
		}
	}

	function handleManualChange(nextValue: string) {
		setCameraError(undefined);
		onChange(nextValue);
	}

	return (
		<div className="space-y-2">
			<label htmlFor={inputId} className={custodyLabelClass}>
				{label}
			</label>
			<div className="flex flex-col gap-2 sm:flex-row">
				<input
					ref={manualInputRef}
					id={inputId}
					value={value}
					onChange={(event) => handleManualChange(event.target.value)}
					placeholder={placeholder ?? 'Paste or type the QR ID'}
					autoComplete="off"
					autoCapitalize="none"
					autoCorrect="off"
					spellCheck={false}
					disabled={disabled}
					aria-invalid={effectiveError !== undefined}
					aria-describedby={
						effectiveError !== undefined ? errorId : hint ? hintId : undefined
					}
					className={custodyInputClass}
				/>
				{isScanning ? (
					<button
						type="button"
						onClick={stopCamera}
						className={`${custodySecondaryButtonClass} shrink-0`}
					>
						Stop camera
					</button>
				) : (
					<button
						type="button"
						onClick={() => {
							startScan().catch(() => undefined);
						}}
						disabled={disabled || isStarting}
						className={`${custodySecondaryButtonClass} shrink-0`}
					>
						{isStarting ? 'Starting camera…' : scanButtonLabel}
					</button>
				)}
			</div>

			<video
				ref={videoRef}
				autoPlay
				muted
				playsInline
				aria-label="Camera preview for QR scanning"
				className={
					isScanning ? 'aspect-video w-full rounded-xl bg-black object-cover' : 'hidden'
				}
			/>
			{isScanning && (
				<div className="rounded-2xl border border-[var(--border)] bg-[var(--bg-soft)] p-3">
					<p role="status" className="text-xs leading-5 text-[var(--text-subtle)]">
						Point the camera at the QR code. Scanning stops after the first valid code.
					</p>
				</div>
			)}

			{effectiveError !== undefined ? (
				<p id={errorId} role="alert" className="text-sm text-[var(--danger-text)]">
					{effectiveError}
				</p>
			) : hint ? (
				<p id={hintId} className="text-xs leading-5 text-[var(--text-subtle)]">
					{hint}
				</p>
			) : null}
		</div>
	);
}
