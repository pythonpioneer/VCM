import {
	normalizeRegistrationNumber,
	REGISTRATION_NUMBER_VALIDATION_MESSAGE,
} from '@vcm/shared/contracts';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { VehicleHistoryPanel } from '@/features/vehicles/components/vehicle-history-panel.tsx';
import {
	useVehicleHistoryById,
	useVehicleHistoryByRegistration,
} from '@/features/vehicles/hooks/use-vehicles.ts';
import { getVehicleHistoryErrorMessage } from '@/features/vehicles/services/vehicle.service.ts';

function getErrorState(error: unknown): { title: string; message: string; action?: 'sign-in' } {
	const message = getVehicleHistoryErrorMessage(error);
	if (message.includes('sign in again')) {
		return { title: 'Session expired', message, action: 'sign-in' };
	}
	if (message.includes('permission')) {
		return { title: 'Access denied', message };
	}
	if (message.includes('not found')) {
		return { title: 'Vehicle not found', message };
	}
	return { title: 'Custody history unavailable', message };
}

function Skeleton() {
	return (
		<div className="space-y-3" aria-hidden="true">
			{['one', 'two', 'three'].map((key) => (
				<div
					key={key}
					className="h-28 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)]"
				/>
			))}
		</div>
	);
}

export function VehicleHistoryPage() {
	const [searchParams, setSearchParams] = useSearchParams();
	const vehicleId = searchParams.get('id')?.trim() || undefined;
	const registrationNumber = searchParams.get('registrationNumber')?.trim() || undefined;
	const [registrationInput, setRegistrationInput] = useState(registrationNumber ?? '');
	const [registrationError, setRegistrationError] = useState<string | undefined>(undefined);
	const normalizedInput = normalizeRegistrationNumber(registrationInput);

	const activeMode = vehicleId ? 'id' : registrationNumber ? 'registration' : undefined;
	const idQuery = useVehicleHistoryById(activeMode === 'id' ? vehicleId : undefined);
	const regQuery = useVehicleHistoryByRegistration(
		activeMode === 'registration' ? registrationNumber : undefined,
	);
	const activeQuery =
		activeMode === 'id' ? idQuery : activeMode === 'registration' ? regQuery : undefined;
	const errorState = useMemo(
		() => (activeQuery?.error ? getErrorState(activeQuery.error) : null),
		[activeQuery?.error],
	);

	return (
		<section className="space-y-5">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
				<div>
					<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
						Vehicles
					</p>
					<h1 className="mt-2 text-3xl font-semibold tracking-tight text-[var(--text)] sm:text-4xl">
						Custody history
					</h1>
					<p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-subtle)]">
						Review movements, status changes, and all handover attempts for a vehicle.
					</p>
				</div>
				<Link
					to="/vehicles"
					className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
				>
					Back to vehicles
				</Link>
			</div>

			<form
				className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-4 shadow-sm"
				onSubmit={(event) => {
					event.preventDefault();
					if (registrationInput.trim().length === 0) return;
					if (normalizedInput === null) {
						setRegistrationError(`${REGISTRATION_NUMBER_VALIDATION_MESSAGE}.`);
						return;
					}
					setRegistrationError(undefined);
					setSearchParams({ registrationNumber: normalizedInput });
				}}
			>
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
					<label className="min-w-0 flex-1 space-y-1.5">
						<span className="block text-sm font-medium text-[var(--text-muted)]">
							Find by registration number
						</span>
						<input
							value={registrationInput}
							onChange={(event) => {
								const value = event.target.value;
								setRegistrationInput(value);
								setRegistrationError(
									value.trim().length > 0 &&
										normalizeRegistrationNumber(value) === null
										? `${REGISTRATION_NUMBER_VALIDATION_MESSAGE}.`
										: undefined,
								);
							}}
							placeholder="Enter registration number"
							autoComplete="off"
							aria-invalid={registrationError !== undefined}
							className="min-h-11 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input)] px-3.5 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] shadow-sm outline-none transition focus:border-sky-500/50 focus:ring-4 focus:ring-sky-500/10 dark:focus:border-sky-400/60"
						/>
						{registrationError && (
							<span
								role="alert"
								className="block text-xs font-medium text-rose-600 dark:text-rose-400"
							>
								{registrationError}
							</span>
						)}
					</label>
					<button
						type="submit"
						disabled={normalizedInput === null || registrationInput.trim().length === 0}
						className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
					>
						Load history
					</button>
				</div>
				{activeMode === 'id' && (
					<p className="mt-2 text-xs leading-5 text-[var(--text-subtle)]">
						Showing history for a selected vehicle. Enter a registration number to look
						up another vehicle.
					</p>
				)}
			</form>

			{!activeMode && (
				<div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">Select a vehicle</h2>
					<p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
						Open history from the vehicles list or enter a registration number above.
					</p>
				</div>
			)}

			{activeQuery?.isLoading && <Skeleton />}

			{activeQuery?.isError && errorState && (
				<div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-solid)] p-8 text-center shadow-sm">
					<h2 className="text-base font-semibold text-[var(--text)]">
						{errorState.title}
					</h2>
					<p role="alert" className="mt-2 text-sm text-[var(--text-muted)]">
						{errorState.message}
					</p>
					<div className="mt-5 flex flex-wrap items-center justify-center gap-3">
						{errorState.action === 'sign-in' ? (
							<Link
								to="/login"
								className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
							>
								Sign in
							</Link>
						) : (
							<button
								type="button"
								onClick={() => {
									activeQuery.refetch().catch(() => undefined);
								}}
								className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
							>
								Try again
							</button>
						)}
					</div>
				</div>
			)}

			{activeQuery?.data && <VehicleHistoryPanel history={activeQuery.data} />}
		</section>
	);
}
