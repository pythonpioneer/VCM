import {
	buildCreateHandoverRequest,
	canViewEmployees,
	type DispatchFieldErrors,
	getEligibleDestinations,
	HANDOVER_MEDIUM_LABELS,
	HANDOVER_REMARKS_MAX_LENGTH,
	HANDOVER_TTL_SECONDS,
	type Handover,
	type HandoverMedium,
	isDispatchEligibleVehicle,
	LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH,
	type LocationListItem,
	type LocationType,
	normalizeScannedId,
	parseDispatchVehicleIdentifier,
	VEHICLE_STATUS_LABELS,
} from '@vcm/shared/contracts';
import { useEffect, useMemo, useState } from 'react';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { useEmployees } from '@/features/employees/hooks/use-employees.ts';
import { useLocations } from '@/features/locations/hooks/use-locations.ts';
import { getLocationsErrorMessage } from '@/features/locations/services/location.service.ts';
import { useVehicles } from '@/features/vehicles/hooks/use-vehicles.ts';
import { getVehicleListErrorMessage } from '@/features/vehicles/services/vehicle.service.ts';
import { useCreateHandover } from '../hooks/use-custody.ts';
import { getDispatchErrorMessage, isCustodyExpiryError } from '../services/custody.service.ts';
import {
	CustodyPageHeader,
	CustodySectionCard,
	custodyInputClass,
	custodyLabelClass,
	custodyPrimaryButtonClass,
	custodySecondaryButtonClass,
	custodySelectClass,
	custodySelectStyle,
	ExpiryCountdown,
	formatDateTime,
} from './custody-ui.tsx';
import { QrScannerField } from './qr-scanner-field.tsx';

const SEARCH_DEBOUNCE_MS = 300;

const LOCATION_TYPE_LABELS: Record<LocationType, string> = {
	PROCUREMENT_POINT: 'Procurement point',
	YARD: 'Yard',
	WAREHOUSE: 'Warehouse',
	WORKSHOP: 'Workshop',
	STORE: 'Store',
	CUSTOMER: 'Customer',
};

function formatLocationType(type: LocationType): string {
	return LOCATION_TYPE_LABELS[type];
}

function getVehicleName(vehicle: {
	brand: string;
	model: string;
	variant: string | null;
	vehicleCode: string;
}): string {
	const parts = [vehicle.brand, vehicle.model, vehicle.variant].filter(
		(part): part is string => typeof part === 'string' && part.trim().length > 0,
	);
	return parts.length > 0 ? parts.join(' ') : vehicle.vehicleCode;
}

function locationName(
	locations: LocationListItem[],
	locationId: string | null | undefined,
): string {
	if (!locationId) {
		return '—';
	}
	const location = locations.find((item) => item.id === locationId);
	return location ? `${location.name} (${location.code})` : locationId;
}

export function DispatchScreen() {
	const session = useAuthSession();
	const employee = session.employee;
	const [vehicleIdentifier, setVehicleIdentifier] = useState('');
	const [destinationId, setDestinationId] = useState('');
	const [medium, setMedium] = useState<HandoverMedium>('RUNNER');
	const [runnerId, setRunnerId] = useState('');
	const [runnerLabel, setRunnerLabel] = useState<string | undefined>(undefined);
	const [logisticServiceVehicleNumber, setLogisticServiceVehicleNumber] = useState('');
	const [remarks, setRemarks] = useState('');
	const [errors, setErrors] = useState<DispatchFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [submitted, setSubmitted] = useState<Handover | null>(null);
	const [vehiclePickSearch, setVehiclePickSearch] = useState('');
	const createHandover = useCreateHandover();
	const vehiclesQuery = useVehicles({});
	const locationsQuery = useLocations();
	const isPending = createHandover.isPending;

	const vehicles = useMemo(() => vehiclesQuery.data?.vehicles ?? [], [vehiclesQuery.data]);
	const locations = useMemo(() => locationsQuery.data?.locations ?? [], [locationsQuery.data]);
	const parsedVehicleIdentifier = parseDispatchVehicleIdentifier(vehicleIdentifier);
	const matchedVehicle =
		parsedVehicleIdentifier === null
			? undefined
			: vehicles.find((vehicle) =>
					parsedVehicleIdentifier.kind === 'vehicleId'
						? vehicle.id === parsedVehicleIdentifier.value
						: vehicle.registrationNumber?.toUpperCase() ===
							parsedVehicleIdentifier.value,
				);
	const isLocationEmployee =
		employee?.role === 'WAREHOUSE_EMPLOYEE' ||
		employee?.role === 'WORKSHOP_EMPLOYEE' ||
		employee?.role === 'SHOWROOM_EMPLOYEE';
	// The source is known from the matched vehicle; location staff always
	// dispatch from their own assigned location.
	const sourceLocationId =
		matchedVehicle?.currentLocationId ??
		(isLocationEmployee ? (employee?.locationId ?? null) : null);
	const destinations = useMemo(
		() => getEligibleDestinations(locations, sourceLocationId),
		[locations, sourceLocationId],
	);
	const selectedDestination = locations.find((location) => location.id === destinationId);
	const eligibleVehicles = useMemo(
		() => vehicles.filter((vehicle) => isDispatchEligibleVehicle(vehicle, employee)),
		[vehicles, employee],
	);
	const pickedVehicles = useMemo(() => {
		const search = vehiclePickSearch.trim().toLowerCase();
		if (!search) {
			return eligibleVehicles;
		}
		return eligibleVehicles.filter((vehicle) =>
			[vehicle.brand, vehicle.model, vehicle.vehicleCode, vehicle.registrationNumber ?? '']
				.join(' ')
				.toLowerCase()
				.includes(search),
		);
	}, [eligibleVehicles, vehiclePickSearch]);

	function clearFieldError(field: keyof DispatchFieldErrors) {
		setSubmitError(undefined);
		setErrors((current) => {
			if (current[field] === undefined) return current;
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (isPending) {
			return;
		}
		setSubmitError(undefined);
		const result = buildCreateHandoverRequest(
			{
				vehicleIdentifier,
				destinationLocationId: destinationId,
				medium,
				runnerId,
				logisticServiceVehicleNumber,
				remarks,
			},
			{ sourceLocationId },
		);
		if (!result.ok) {
			setErrors(result.errors);
			return;
		}
		setErrors({});
		createHandover.mutate(result.data, {
			onSuccess: (handover) => {
				setSubmitted(handover);
				setVehicleIdentifier('');
				setDestinationId('');
				setRunnerId('');
				setRunnerLabel(undefined);
				setLogisticServiceVehicleNumber('');
				setRemarks('');
				vehiclesQuery.refetch().catch(() => undefined);
			},
			onError: (error) => {
				setSubmitError(
					isCustodyExpiryError(error)
						? `${getDispatchErrorMessage(error)} Refresh the vehicle list before dispatching again.`
						: getDispatchErrorMessage(error),
				);
			},
		});
	}

	function resetForAnotherDispatch() {
		setSubmitted(null);
		setSubmitError(undefined);
		setErrors({});
	}

	if (employee === null) {
		return null;
	}

	const canPickRunner = canViewEmployees(employee.role);

	return (
		<section aria-labelledby="dispatch-heading" className="space-y-6">
			<div id="dispatch-heading">
				<CustodyPageHeader
					title="Dispatch a vehicle"
					description="Scan the bike QR, choose where it goes, and send it with a runner or a logistic service. The vehicle stays put until the assigned pickup or arrival is scanned."
				/>
			</div>

			{submitted !== null && (
				<div
					role="status"
					className="space-y-3 rounded-2xl border border-[var(--success-border)] bg-[var(--success-bg)] p-5 shadow-sm"
				>
					<h2 className="text-base font-semibold text-[var(--text)]">
						{submitted.medium === 'RUNNER'
							? 'Waiting for the runner pickup'
							: 'Vehicle in transit with logistic service'}
					</h2>
					{submitted.medium === 'RUNNER' ? (
						<p className="text-sm leading-6 text-[var(--text-muted)]">
							Ask the runner to scan the bike QR within {HANDOVER_TTL_SECONDS / 60}{' '}
							minutes. Vehicle custody and location are unchanged until pickup.
							{submitted.expiresAt ? (
								<>
									{' '}
									Expires at {formatDateTime(submitted.expiresAt)} (
									<ExpiryCountdown expiresAt={submitted.expiresAt} />
									).
								</>
							) : null}
						</p>
					) : (
						<p className="text-sm leading-6 text-[var(--text-muted)]">
							The vehicle is marked in transit via logistic service{' '}
							<span className="font-semibold text-[var(--text)]">
								{submitted.logisticServiceVehicleNumber ?? ''}
							</span>
							. Destination staff must scan the bike QR to accept it — there is no
							expiry for logistic handovers.
						</p>
					)}
					<button
						type="button"
						onClick={resetForAnotherDispatch}
						className={custodySecondaryButtonClass}
					>
						Dispatch another vehicle
					</button>
				</div>
			)}

			<form noValidate onSubmit={handleSubmit} className="space-y-6">
				{submitError !== undefined && (
					<div
						role="alert"
						className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-3 text-sm leading-5 text-[var(--danger-text)]"
					>
						{submitError}
					</div>
				)}

				<CustodySectionCard
					title="1. Vehicle"
					description="Scan the vehicle QR, enter its UUID or RC number, or pick an eligible vehicle from the list."
				>
					<div className="space-y-4">
						<QrScannerField
							label="Vehicle QR / RC number"
							value={vehicleIdentifier}
							onChange={(value) => {
								setVehicleIdentifier(value);
								clearFieldError('vehicleIdentifier');
							}}
							error={errors.vehicleIdentifier}
							hint="Scan the bike QR, paste the UUID payload, or enter the RC number (letters and digits only)."
							placeholder="Vehicle QR UUID or RC number"
							disabled={isPending}
						/>

						{matchedVehicle ? (
							<div className="rounded-xl border border-[var(--border)] bg-[var(--bg-soft)] px-4 py-3 text-sm">
								<p className="font-semibold text-[var(--text)]">
									{getVehicleName(matchedVehicle)}
								</p>
								<p className="mt-0.5 text-[var(--text-muted)]">
									{matchedVehicle.vehicleCode} ·{' '}
									{VEHICLE_STATUS_LABELS[matchedVehicle.status]} · currently at{' '}
									{matchedVehicle.currentLocationName ?? 'an unknown location'}
								</p>
							</div>
						) : parsedVehicleIdentifier !== null && !vehiclesQuery.isLoading ? (
							<p
								role="status"
								className="text-xs leading-5 text-[var(--text-subtle)]"
							>
								This vehicle is not in your eligible list. The server will validate
								it when you dispatch.
							</p>
						) : null}

						<div className="space-y-2">
							<label htmlFor="dispatch-vehicle-search" className={custodyLabelClass}>
								Pick an eligible vehicle{' '}
								<span className="font-normal text-[var(--text-subtle)]">
									(optional)
								</span>
							</label>
							<input
								id="dispatch-vehicle-search"
								value={vehiclePickSearch}
								onChange={(event) => setVehiclePickSearch(event.target.value)}
								placeholder="Filter by name, code, or registration…"
								autoComplete="off"
								disabled={isPending || vehiclesQuery.isLoading}
								className={custodyInputClass}
							/>
							{vehiclesQuery.isError && vehiclesQuery.data === undefined ? (
								<div
									role="alert"
									className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]"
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
							) : vehiclesQuery.isLoading ? (
								<p role="status" className="text-xs text-[var(--text-subtle)]">
									Loading vehicles…
								</p>
							) : (
								<select
									aria-label="Eligible vehicles"
									value={matchedVehicle?.id ?? ''}
									onChange={(event) => {
										setVehicleIdentifier(event.target.value);
										clearFieldError('vehicleIdentifier');
									}}
									disabled={isPending || pickedVehicles.length === 0}
									className={custodySelectClass}
									style={custodySelectStyle}
								>
									<option value="">
										{pickedVehicles.length === 0
											? 'No eligible vehicles'
											: 'Select a vehicle'}
									</option>
									{pickedVehicles.map((vehicle) => (
										<option key={vehicle.id} value={vehicle.id}>
											{getVehicleName(vehicle)} ({vehicle.vehicleCode}) —{' '}
											{vehicle.currentLocationName ?? 'At a location'}
										</option>
									))}
								</select>
							)}
						</div>
					</div>
				</CustodySectionCard>

				<CustodySectionCard
					title="2. Destination"
					description="Active locations other than customer sites. The vehicle's current location is excluded."
				>
					{locationsQuery.isError && locationsQuery.data === undefined ? (
						<div
							role="alert"
							className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-sm text-[var(--danger-text)]"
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
					) : (
						<div className="space-y-1.5">
							<label htmlFor="dispatch-destination" className={custodyLabelClass}>
								Destination location
							</label>
							<select
								id="dispatch-destination"
								value={destinationId}
								onChange={(event) => {
									setDestinationId(event.target.value);
									clearFieldError('destinationLocationId');
								}}
								disabled={isPending || locationsQuery.isLoading}
								aria-invalid={errors.destinationLocationId !== undefined}
								className={custodySelectClass}
								style={custodySelectStyle}
							>
								<option value="">
									{locationsQuery.isLoading
										? 'Loading locations…'
										: destinations.length === 0
											? 'No eligible destinations'
											: 'Select a destination'}
								</option>
								{destinations.map((location) => (
									<option key={location.id} value={location.id}>
										{location.name} ({location.code}) ·{' '}
										{formatLocationType(location.type)}
									</option>
								))}
							</select>
							{errors.destinationLocationId ? (
								<p role="alert" className="text-sm text-[var(--danger-text)]">
									{errors.destinationLocationId}
								</p>
							) : selectedDestination ? (
								<p className="text-xs leading-5 text-[var(--text-subtle)]">
									{selectedDestination.name} ({selectedDestination.code}) ·{' '}
									{formatLocationType(selectedDestination.type)}
								</p>
							) : null}
						</div>
					)}
				</CustodySectionCard>

				<CustodySectionCard
					title="3. Transport"
					description="Runners pick up by scanning the bike QR. Logistic service vehicles go straight into transit."
				>
					<div className="space-y-4">
						<div className="grid gap-2 sm:grid-cols-2">
							{(['RUNNER', 'LOGISTIC_SERVICE'] as const).map((option) => {
								const selected = medium === option;
								return (
									<button
										key={option}
										type="button"
										aria-pressed={selected}
										disabled={isPending}
										onClick={() => {
											setMedium(option);
											clearFieldError('medium');
											setErrors((current) => ({
												...current,
												runnerId: undefined,
												logisticServiceVehicleNumber: undefined,
											}));
										}}
										className={`min-h-11 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60 ${
											selected
												? 'border-sky-500/50 bg-[var(--bg-soft)] text-[var(--text)]'
												: 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
										}`}
									>
										{HANDOVER_MEDIUM_LABELS[option]}
										<span className="mt-0.5 block text-xs font-normal text-[var(--text-subtle)]">
											{option === 'RUNNER'
												? `Pickup scan within ${HANDOVER_TTL_SECONDS / 60} minutes`
												: 'In transit immediately, no expiry'}
										</span>
									</button>
								);
							})}
						</div>
						{errors.medium ? (
							<p role="alert" className="text-sm text-[var(--danger-text)]">
								{errors.medium}
							</p>
						) : null}

						{medium === 'RUNNER' ? (
							<div className="space-y-4">
								{canPickRunner && (
									<RunnerDirectoryPicker
										value={runnerId}
										onSelect={(id, label) => {
											setRunnerId(id);
											setRunnerLabel(label);
											clearFieldError('runnerId');
										}}
									/>
								)}
								<QrScannerField
									label="Runner QR"
									value={runnerId}
									onChange={(value) => {
										setRunnerId(value);
										setRunnerLabel(undefined);
										clearFieldError('runnerId');
									}}
									error={errors.runnerId}
									hint={
										canPickRunner
											? 'Scan the runner QR, or pick a runner from the directory above.'
											: 'Scan the runner QR badge or paste the runner ID. The employee directory is not available for your role.'
									}
									placeholder="Runner ID (UUID)"
									disabled={isPending}
								/>
								{runnerLabel ? (
									<p role="status" className="text-sm text-[var(--text-muted)]">
										Runner:{' '}
										<span className="font-semibold text-[var(--text)]">
											{runnerLabel}
										</span>
									</p>
								) : normalizeScannedId(runnerId) !== null ? (
									<p role="status" className="text-sm text-[var(--text-muted)]">
										Runner ID:{' '}
										<span className="font-mono text-xs text-[var(--text)]">
											{normalizeScannedId(runnerId)}
										</span>
									</p>
								) : null}
							</div>
						) : (
							<div className="space-y-1.5">
								<label
									htmlFor="dispatch-logistic-number"
									className={custodyLabelClass}
								>
									Logistic service vehicle number
								</label>
								<input
									id="dispatch-logistic-number"
									value={logisticServiceVehicleNumber}
									onChange={(event) => {
										setLogisticServiceVehicleNumber(event.target.value);
										clearFieldError('logisticServiceVehicleNumber');
									}}
									maxLength={LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH}
									placeholder="e.g. DL-01-AB-1234"
									autoComplete="off"
									disabled={isPending}
									aria-invalid={errors.logisticServiceVehicleNumber !== undefined}
									className={custodyInputClass}
								/>
								{errors.logisticServiceVehicleNumber ? (
									<p role="alert" className="text-sm text-[var(--danger-text)]">
										{errors.logisticServiceVehicleNumber}
									</p>
								) : (
									<p className="text-xs leading-5 text-[var(--text-subtle)]">
										Number of the logistic service vehicle carrying this bike
										(1–{LOGISTIC_SERVICE_VEHICLE_NUMBER_MAX_LENGTH} characters).
									</p>
								)}
							</div>
						)}

						<div className="space-y-1.5">
							<label htmlFor="dispatch-remarks" className={custodyLabelClass}>
								Remarks{' '}
								<span className="font-normal text-[var(--text-subtle)]">
									(optional)
								</span>
							</label>
							<textarea
								id="dispatch-remarks"
								value={remarks}
								onChange={(event) => {
									setRemarks(event.target.value);
									clearFieldError('remarks');
								}}
								maxLength={HANDOVER_REMARKS_MAX_LENGTH}
								rows={3}
								placeholder="Optional note for the receiver"
								disabled={isPending}
								aria-invalid={errors.remarks !== undefined}
								className={custodyInputClass}
							/>
							<p className="flex items-center justify-between text-xs text-[var(--text-subtle)]">
								<span>
									{errors.remarks ? (
										<span role="alert" className="text-[var(--danger-text)]">
											{errors.remarks}
										</span>
									) : (
										'Shown to the receiving side with the handover.'
									)}
								</span>
								<span aria-hidden="true">
									{remarks.length}/{HANDOVER_REMARKS_MAX_LENGTH}
								</span>
							</p>
						</div>
					</div>
				</CustodySectionCard>

				<CustodySectionCard title="4. Confirm dispatch">
					<dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
						<SummaryField
							label="Vehicle"
							value={
								matchedVehicle
									? `${getVehicleName(matchedVehicle)} (${matchedVehicle.vehicleCode})`
									: parsedVehicleIdentifier === null
										? '—'
										: parsedVehicleIdentifier.kind === 'registrationNumber'
											? `RC ${parsedVehicleIdentifier.value}`
											: parsedVehicleIdentifier.value
							}
						/>
						<SummaryField
							label="From"
							value={locationName(locations, sourceLocationId)}
						/>
						<SummaryField
							label="Destination"
							value={
								selectedDestination
									? `${selectedDestination.name} (${selectedDestination.code})`
									: '—'
							}
						/>
						<SummaryField label="Transport" value={HANDOVER_MEDIUM_LABELS[medium]} />
						{medium === 'RUNNER' ? (
							<SummaryField
								label="Runner"
								value={runnerLabel ?? normalizeScannedId(runnerId) ?? '—'}
							/>
						) : (
							<SummaryField
								label="Logistic vehicle"
								value={logisticServiceVehicleNumber.trim() || '—'}
							/>
						)}
						{remarks.trim() ? (
							<SummaryField label="Remarks" value={remarks.trim()} />
						) : null}
					</dl>
					<button
						type="submit"
						disabled={isPending}
						aria-busy={isPending}
						className={`${custodyPrimaryButtonClass} mt-5 w-full sm:w-auto`}
					>
						{isPending && (
							<span
								aria-hidden="true"
								className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
							/>
						)}
						{isPending ? 'Dispatching…' : 'Confirm dispatch'}
					</button>
				</CustodySectionCard>
			</form>
		</section>
	);
}

function SummaryField({ label, value }: { label: string; value: string }) {
	return (
		<div>
			<dt className="text-xs font-semibold tracking-wider text-[var(--text-subtle)] uppercase">
				{label}
			</dt>
			<dd className="mt-1 break-words font-medium text-[var(--text)]">{value}</dd>
		</div>
	);
}

/**
 * Directory runner picker for ADMIN/OM sessions only. It is mounted
 * conditionally so location-employee sessions never call GET /employees.
 */
function RunnerDirectoryPicker({
	value,
	onSelect,
}: {
	value: string;
	onSelect: (id: string, label: string) => void;
}) {
	const [searchInput, setSearchInput] = useState('');
	const [debouncedSearch, setDebouncedSearch] = useState('');

	useEffect(() => {
		const timer = setTimeout(() => setDebouncedSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [searchInput]);

	const employeesQuery = useEmployees(debouncedSearch ? { search: debouncedSearch } : {});
	const runners = (employeesQuery.data?.employees ?? []).filter(
		(item) => item.role === 'RUNNER' && item.isActive,
	);

	return (
		<div className="space-y-2">
			<label htmlFor="dispatch-runner-search" className={custodyLabelClass}>
				Choose a runner{' '}
				<span className="font-normal text-[var(--text-subtle)]">(optional)</span>
			</label>
			<input
				id="dispatch-runner-search"
				value={searchInput}
				onChange={(event) => setSearchInput(event.target.value)}
				placeholder="Search runners by name or email…"
				autoComplete="off"
				className={custodyInputClass}
			/>
			{employeesQuery.isError && employeesQuery.data === undefined ? (
				<p role="alert" className="text-sm text-[var(--danger-text)]">
					Runner directory unavailable. Scan the runner QR instead.
				</p>
			) : (
				<select
					aria-label="Active runners"
					value={value}
					onChange={(event) => {
						const selected = runners.find((item) => item.id === event.target.value);
						if (selected) {
							onSelect(selected.id, `${selected.name} (${selected.employeeCode})`);
						}
					}}
					disabled={employeesQuery.isLoading || runners.length === 0}
					className={custodySelectClass}
					style={custodySelectStyle}
				>
					<option value="">
						{employeesQuery.isLoading
							? 'Loading runners…'
							: runners.length === 0
								? 'No active runners found'
								: 'Select a runner'}
					</option>
					{runners.map((runner) => (
						<option key={runner.id} value={runner.id}>
							{runner.name} ({runner.employeeCode})
						</option>
					))}
				</select>
			)}
		</div>
	);
}
