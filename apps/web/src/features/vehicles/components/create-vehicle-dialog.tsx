import {
	type CreateVehicleFieldErrors,
	type CreateVehicleFormValues,
	EMPTY_CREATE_VEHICLE_FORM,
	type LocationListItem,
	parseCreateVehicleForm,
	VEHICLE_FORM_LIMITS,
	VEHICLE_STATUS_LABELS,
	VEHICLE_STATUSES,
	type VehicleListItem,
} from '@vcm/shared/contracts';
import {
	type FormEvent,
	type MouseEvent,
	type ReactNode,
	useEffect,
	useId,
	useRef,
	useState,
} from 'react';
import { useCreateVehicle } from '../hooks/use-create-vehicle.ts';
import { getCreateVehicleErrorMessage } from '../services/vehicle.service.ts';

interface CreateVehicleDialogProps {
	locations: LocationListItem[];
	isLocationsLoading: boolean;
	locationsError: string | undefined;
	onRetryLocations: () => void;
	onClose: () => void;
	onCreated: (vehicle: VehicleListItem) => void;
}

const inputClass =
	'w-full min-h-11 rounded-xl border border-[var(--input-border)] bg-[var(--input)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] shadow-sm outline-none transition focus:border-sky-500/50 focus:ring-4 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60 dark:focus:border-sky-400/60';
const selectClass = `${inputClass} appearance-none pr-10`;
const selectStyle = {
	backgroundImage:
		"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3E%3Cpath stroke='%2394a3b8' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.8' d='m6 8 4 4 4-4'/%3E%3C/svg%3E\")",
	backgroundPosition: 'right 0.75rem center',
	backgroundRepeat: 'no-repeat',
	backgroundSize: '1.25rem 1.25rem',
} as const;

const labelClass = 'block text-sm font-medium text-[var(--text-muted)]';

export function CreateVehicleDialog({
	locations,
	isLocationsLoading,
	locationsError,
	onRetryLocations,
	onClose,
	onCreated,
}: CreateVehicleDialogProps) {
	const [values, setValues] = useState<CreateVehicleFormValues>({ ...EMPTY_CREATE_VEHICLE_FORM });
	const [errors, setErrors] = useState<CreateVehicleFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const vehicleCodeRef = useRef<HTMLInputElement>(null);
	const chassisRef = useRef<HTMLInputElement>(null);
	const engineRef = useRef<HTMLInputElement>(null);
	const registrationRef = useRef<HTMLInputElement>(null);
	const brandRef = useRef<HTMLInputElement>(null);
	const modelRef = useRef<HTMLInputElement>(null);
	const variantRef = useRef<HTMLInputElement>(null);
	const colorRef = useRef<HTMLInputElement>(null);
	const statusRef = useRef<HTMLSelectElement>(null);
	const locationRef = useRef<HTMLSelectElement>(null);
	const formId = useId();
	const titleId = `${formId}-title`;
	const descriptionId = `${formId}-description`;
	const createVehicle = useCreateVehicle();
	const activeLocations = locations.filter((location) => location.isActive);
	const isSubmitDisabled =
		createVehicle.isPending || isLocationsLoading || activeLocations.length === 0;

	useEffect(() => {
		const dialog = dialogRef.current;
		if (dialog !== null && !dialog.open) {
			dialog.showModal();
		}
	}, []);

	function errorId(field: keyof CreateVehicleFieldErrors) {
		return `${formId}-${field}-error`;
	}

	function updateField<K extends keyof CreateVehicleFormValues>(
		field: K,
		value: CreateVehicleFormValues[K],
	) {
		setValues((current) => ({ ...current, [field]: value }));
		setSubmitError(undefined);
		setErrors((current) => {
			if (current[field] === undefined) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function focusFirstError(fieldErrors: CreateVehicleFieldErrors) {
		const order: Array<keyof CreateVehicleFieldErrors> = [
			'vehicleCode',
			'chassisNumber',
			'engineNumber',
			'registrationNumber',
			'brand',
			'model',
			'variant',
			'color',
			'status',
			'procurementLocationId',
		];
		const first = order.find((field) => fieldErrors[field] !== undefined);
		const map: Partial<Record<keyof CreateVehicleFieldErrors, HTMLElement | null>> = {
			vehicleCode: vehicleCodeRef.current,
			chassisNumber: chassisRef.current,
			engineNumber: engineRef.current,
			registrationNumber: registrationRef.current,
			brand: brandRef.current,
			model: modelRef.current,
			variant: variantRef.current,
			color: colorRef.current,
			status: statusRef.current,
			procurementLocationId: locationRef.current,
		};
		if (first) map[first]?.focus();
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (createVehicle.isPending) return;
		setSubmitError(undefined);
		const result = parseCreateVehicleForm(values);
		if (!result.ok) {
			setErrors(result.errors);
			focusFirstError(result.errors);
			return;
		}
		setErrors({});
		createVehicle.mutate(result.data, {
			onSuccess: (vehicle) => onCreated(vehicle),
			onError: (error) => setSubmitError(getCreateVehicleErrorMessage(error)),
		});
	}

	function handleBackdropMouseDown(event: MouseEvent<HTMLDialogElement>) {
		if (event.target === event.currentTarget && !createVehicle.isPending) {
			onClose();
		}
	}

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			aria-describedby={descriptionId}
			onCancel={(event) => {
				event.preventDefault();
				if (!createVehicle.isPending) onClose();
			}}
			onMouseDown={handleBackdropMouseDown}
			className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] p-0 text-[var(--text)] shadow-[0_24px_100px_rgba(15,23,42,0.28)] backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm dark:shadow-[0_24px_100px_rgba(0,0,0,0.65)]"
		>
			<div className="p-5 sm:p-7">
				<div className="flex items-start justify-between gap-4">
					<div>
						<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
							Inventory
						</p>
						<h2 id={titleId} className="mt-1.5 text-2xl font-semibold tracking-tight">
							Add vehicle
						</h2>
						<p
							id={descriptionId}
							className="mt-1.5 text-sm leading-6 text-[var(--text-subtle)]"
						>
							Register a vehicle with its identifiers and procurement location.
						</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						disabled={createVehicle.isPending}
						aria-label="Close add vehicle dialog"
						className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-lg text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
					>
						×
					</button>
				</div>

				<form noValidate onSubmit={handleSubmit} className="mt-6 space-y-5">
					{submitError !== undefined && (
						<div
							role="alert"
							className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm leading-5 text-[var(--danger-text)]"
						>
							{submitError}
						</div>
					)}

					<div className="grid gap-4 sm:grid-cols-2">
						<Field
							label="Vehicle code"
							htmlFor={`${formId}-vehicleCode`}
							error={errors.vehicleCode}
							errorId={errorId('vehicleCode')}
							hint="Use format VEH-001."
						>
							<input
								ref={vehicleCodeRef}
								id={`${formId}-vehicleCode`}
								name="vehicleCode"
								value={values.vehicleCode}
								onChange={(e) => updateField('vehicleCode', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.vehicleCodeMaxLength}
								placeholder="VEH-001"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.vehicleCode !== undefined}
								aria-describedby={
									errors.vehicleCode
										? errorId('vehicleCode')
										: `${formId}-vehicleCode-hint`
								}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Chassis number"
							htmlFor={`${formId}-chassisNumber`}
							error={errors.chassisNumber}
							errorId={errorId('chassisNumber')}
						>
							<input
								ref={chassisRef}
								id={`${formId}-chassisNumber`}
								name="chassisNumber"
								value={values.chassisNumber}
								onChange={(e) => updateField('chassisNumber', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.chassisNumberMaxLength}
								placeholder="Chassis number"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.chassisNumber !== undefined}
								aria-describedby={
									errors.chassisNumber ? errorId('chassisNumber') : undefined
								}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Engine number"
							htmlFor={`${formId}-engineNumber`}
							error={errors.engineNumber}
							errorId={errorId('engineNumber')}
							optional
						>
							<input
								ref={engineRef}
								id={`${formId}-engineNumber`}
								name="engineNumber"
								value={values.engineNumber}
								onChange={(e) => updateField('engineNumber', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.engineNumberMaxLength}
								placeholder="Engine number"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.engineNumber !== undefined}
								aria-describedby={
									errors.engineNumber ? errorId('engineNumber') : undefined
								}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Registration number"
							htmlFor={`${formId}-registrationNumber`}
							error={errors.registrationNumber}
							errorId={errorId('registrationNumber')}
							optional
						>
							<input
								ref={registrationRef}
								id={`${formId}-registrationNumber`}
								name="registrationNumber"
								value={values.registrationNumber}
								onChange={(e) => updateField('registrationNumber', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.registrationNumberMaxLength}
								placeholder="e.g. KA01AB1234"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.registrationNumber !== undefined}
								aria-describedby={
									errors.registrationNumber
										? errorId('registrationNumber')
										: undefined
								}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Brand"
							htmlFor={`${formId}-brand`}
							error={errors.brand}
							errorId={errorId('brand')}
						>
							<input
								ref={brandRef}
								id={`${formId}-brand`}
								name="brand"
								value={values.brand}
								onChange={(e) => updateField('brand', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.brandMaxLength}
								placeholder="e.g. Honda"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.brand !== undefined}
								aria-describedby={errors.brand ? errorId('brand') : undefined}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Model"
							htmlFor={`${formId}-model`}
							error={errors.model}
							errorId={errorId('model')}
						>
							<input
								ref={modelRef}
								id={`${formId}-model`}
								name="model"
								value={values.model}
								onChange={(e) => updateField('model', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.modelMaxLength}
								placeholder="e.g. Activa"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.model !== undefined}
								aria-describedby={errors.model ? errorId('model') : undefined}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Variant"
							htmlFor={`${formId}-variant`}
							error={errors.variant}
							errorId={errorId('variant')}
							optional
						>
							<input
								ref={variantRef}
								id={`${formId}-variant`}
								name="variant"
								value={values.variant}
								onChange={(e) => updateField('variant', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.variantMaxLength}
								placeholder="e.g. 6G DLX"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.variant !== undefined}
								aria-describedby={errors.variant ? errorId('variant') : undefined}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Color"
							htmlFor={`${formId}-color`}
							error={errors.color}
							errorId={errorId('color')}
							optional
						>
							<input
								ref={colorRef}
								id={`${formId}-color`}
								name="color"
								value={values.color}
								onChange={(e) => updateField('color', e.target.value)}
								maxLength={VEHICLE_FORM_LIMITS.colorMaxLength}
								placeholder="e.g. Black"
								autoComplete="off"
								disabled={createVehicle.isPending}
								aria-invalid={errors.color !== undefined}
								aria-describedby={errors.color ? errorId('color') : undefined}
								className={inputClass}
							/>
						</Field>
						<Field
							label="Status"
							htmlFor={`${formId}-status`}
							error={errors.status}
							errorId={errorId('status')}
						>
							<select
								ref={statusRef}
								id={`${formId}-status`}
								name="status"
								value={values.status}
								onChange={(e) =>
									updateField(
										'status',
										e.target.value as CreateVehicleFormValues['status'],
									)
								}
								disabled={createVehicle.isPending}
								aria-invalid={errors.status !== undefined}
								aria-describedby={errors.status ? errorId('status') : undefined}
								className={selectClass}
								style={selectStyle}
							>
								{VEHICLE_STATUSES.map((status) => (
									<option key={status} value={status}>
										{VEHICLE_STATUS_LABELS[status]}
									</option>
								))}
							</select>
						</Field>
						<Field
							label="Procurement location"
							htmlFor={`${formId}-procurementLocationId`}
							error={errors.procurementLocationId}
							errorId={errorId('procurementLocationId')}
							hint={locationsError ? undefined : 'Where this vehicle was procured.'}
						>
							<select
								ref={locationRef}
								id={`${formId}-procurementLocationId`}
								name="procurementLocationId"
								value={values.procurementLocationId}
								onChange={(e) =>
									updateField('procurementLocationId', e.target.value)
								}
								disabled={
									createVehicle.isPending ||
									isLocationsLoading ||
									locationsError !== undefined
								}
								aria-invalid={errors.procurementLocationId !== undefined}
								aria-describedby={
									errors.procurementLocationId
										? errorId('procurementLocationId')
										: locationsError
											? `${formId}-location-error`
											: `${formId}-procurementLocationId-hint`
								}
								className={selectClass}
								style={selectStyle}
							>
								<option value="">
									{isLocationsLoading
										? 'Loading locations…'
										: locationsError
											? 'Locations unavailable'
											: 'Select a location'}
								</option>
								{activeLocations.map((location) => (
									<option key={location.id} value={location.id}>
										{location.name} ({location.code})
									</option>
								))}
							</select>
							{locationsError !== undefined && !isLocationsLoading && (
								<div
									id={`${formId}-location-error`}
									className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]"
								>
									<span>{locationsError}</span>
									<button
										type="button"
										onClick={onRetryLocations}
										className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
									>
										Retry
									</button>
								</div>
							)}
						</Field>
					</div>

					<div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:justify-end">
						<button
							type="button"
							onClick={onClose}
							disabled={createVehicle.isPending}
							className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-5 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSubmitDisabled}
							className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{createVehicle.isPending && (
								<span
									aria-hidden="true"
									className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
								/>
							)}
							{createVehicle.isPending ? 'Creating vehicle…' : 'Create vehicle'}
						</button>
					</div>
				</form>
			</div>
		</dialog>
	);
}

function Field({
	label,
	htmlFor,
	error,
	errorId,
	hint,
	optional,
	children,
}: {
	label: string;
	htmlFor: string;
	error?: string;
	errorId: string;
	hint?: string;
	optional?: boolean;
	children: ReactNode;
}) {
	const hintId = `${htmlFor}-hint`;
	return (
		<div className="space-y-1.5">
			<label htmlFor={htmlFor} className={labelClass}>
				{label}{' '}
				{optional ? (
					<span className="font-normal text-[var(--text-subtle)]">(optional)</span>
				) : null}
			</label>
			{children}
			{error ? (
				<p id={errorId} className="text-sm text-[var(--danger-text)]">
					{error}
				</p>
			) : hint ? (
				<p id={hintId} className="text-xs leading-5 text-[var(--text-subtle)]">
					{hint}
				</p>
			) : null}
		</div>
	);
}
