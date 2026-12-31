import {
	ASSIGNABLE_EMPLOYEE_ROLES,
	type CreateEmployeeFieldErrors,
	type CreateEmployeeFormValues,
	canAssignLocationTypeToRole,
	EMPLOYEE_FORM_LIMITS,
	EMPLOYEE_ROLE_DESCRIPTIONS,
	EMPLOYEE_ROLE_LABELS,
	EMPTY_CREATE_EMPLOYEE_FORM,
	type Employee,
	getAssignableEmployeeCodePrefix,
	isAssignableEmployeeRole,
	isEmployeeLocationForbidden,
	isEmployeeLocationRequired,
	type LocationListItem,
	normalizeEmployeeCodeSuffix,
	parseCreateEmployeeForm,
} from '@vcm/shared/contracts';
import { type FormEvent, type MouseEvent, useEffect, useId, useRef, useState } from 'react';
import { useCreateEmployee } from '../hooks/use-create-employee.ts';
import { getCreateEmployeeErrorMessage } from '../services/employee.service.ts';

interface CreateEmployeeDialogProps {
	locations: LocationListItem[];
	isLocationsLoading: boolean;
	locationsError: string | undefined;
	onRetryLocations: () => void;
	onClose: () => void;
	onCreated: (employee: Employee) => void;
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

export function CreateEmployeeDialog({
	locations,
	isLocationsLoading,
	locationsError,
	onRetryLocations,
	onClose,
	onCreated,
}: CreateEmployeeDialogProps) {
	const [values, setValues] = useState<CreateEmployeeFormValues>({
		...EMPTY_CREATE_EMPLOYEE_FORM,
	});
	const [errors, setErrors] = useState<CreateEmployeeFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const [showPassword, setShowPassword] = useState(false);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const employeeCodeSuffixRef = useRef<HTMLInputElement>(null);
	const nameRef = useRef<HTMLInputElement>(null);
	const emailRef = useRef<HTMLInputElement>(null);
	const phoneRef = useRef<HTMLInputElement>(null);
	const passwordRef = useRef<HTMLInputElement>(null);
	const roleRef = useRef<HTMLSelectElement>(null);
	const locationRef = useRef<HTMLSelectElement>(null);
	const formId = useId();
	const titleId = `${formId}-title`;
	const descriptionId = `${formId}-description`;
	const errorId = (field: keyof CreateEmployeeFieldErrors) => `${formId}-${field}-error`;
	const createEmployee = useCreateEmployee();
	const selectedRole = values.role === '' ? null : values.role;
	const rolePrefix = selectedRole === null ? null : getAssignableEmployeeCodePrefix(selectedRole);
	const locationRequired = selectedRole !== null && isEmployeeLocationRequired(selectedRole);
	const locationForbidden = selectedRole !== null && isEmployeeLocationForbidden(selectedRole);
	const activeLocations = locations.filter((location) => {
		if (!location.isActive) return false;
		if (selectedRole === null) return true;
		return canAssignLocationTypeToRole(selectedRole, location.type);
	});
	const isSubmitDisabled =
		createEmployee.isPending ||
		selectedRole === null ||
		(isLocationsLoading && locationRequired) ||
		(locationRequired && activeLocations.length === 0);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (dialog !== null && !dialog.open) {
			dialog.showModal();
		}
	}, []);

	function updateField<K extends keyof CreateEmployeeFormValues>(
		field: K,
		value: CreateEmployeeFormValues[K],
	) {
		setValues((current) => ({ ...current, [field]: value }));
		setSubmitError(undefined);
		setErrors((current) => {
			if (current[field] === undefined) {
				return current;
			}
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function focusFirstError(fieldErrors: CreateEmployeeFieldErrors) {
		const fieldOrder: Array<keyof CreateEmployeeFieldErrors> = [
			'employeeCodeSuffix',
			'name',
			'email',
			'phone',
			'password',
			'role',
			'locationId',
		];
		const firstInvalid = fieldOrder.find((field) => fieldErrors[field] !== undefined);
		switch (firstInvalid) {
			case 'employeeCodeSuffix':
				employeeCodeSuffixRef.current?.focus();
				break;
			case 'name':
				nameRef.current?.focus();
				break;
			case 'email':
				emailRef.current?.focus();
				break;
			case 'phone':
				phoneRef.current?.focus();
				break;
			case 'password':
				passwordRef.current?.focus();
				break;
			case 'role':
				roleRef.current?.focus();
				break;
			case 'locationId':
				locationRef.current?.focus();
				break;
			default:
				break;
		}
	}

	function handleRoleChange(nextRoleValue: string) {
		const nextRole: CreateEmployeeFormValues['role'] = isAssignableEmployeeRole(nextRoleValue)
			? nextRoleValue
			: '';
		setValues((current) => {
			const next = { ...current, role: nextRole };
			if (nextRole === '') {
				return { ...next, locationId: '' };
			}
			if (isEmployeeLocationForbidden(nextRole)) {
				return { ...next, locationId: '' };
			}
			if (current.locationId !== '') {
				const selectedLocation = locations.find(
					(location) => location.id === current.locationId,
				);
				if (
					selectedLocation === undefined ||
					!canAssignLocationTypeToRole(nextRole, selectedLocation.type)
				) {
					return { ...next, locationId: '' };
				}
			}
			return next;
		});
		setSubmitError(undefined);
		// Role and location validation errors no longer apply after a role change.
		setErrors((current) => ({ ...current, role: undefined, locationId: undefined }));
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (createEmployee.isPending) {
			return;
		}

		setSubmitError(undefined);
		const result = parseCreateEmployeeForm(values);
		if (!result.ok) {
			setErrors(result.errors);
			focusFirstError(result.errors);
			return;
		}

		setErrors({});
		createEmployee.mutate(result.data, {
			onSuccess: (employee) => {
				onCreated(employee);
			},
			onError: (error) => {
				setSubmitError(getCreateEmployeeErrorMessage(error));
			},
		});
	}

	function handleBackdropMouseDown(event: MouseEvent<HTMLDialogElement>) {
		if (event.target === event.currentTarget && !createEmployee.isPending) {
			onClose();
		}
	}

	const selectedRoleDescription =
		values.role !== '' ? EMPLOYEE_ROLE_DESCRIPTIONS[values.role] : undefined;

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby={titleId}
			aria-describedby={descriptionId}
			onCancel={(event) => {
				event.preventDefault();
				if (!createEmployee.isPending) {
					onClose();
				}
			}}
			onMouseDown={handleBackdropMouseDown}
			className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface-solid)] p-0 text-[var(--text)] shadow-[0_24px_100px_rgba(15,23,42,0.28)] backdrop:bg-slate-950/55 backdrop:backdrop-blur-sm dark:shadow-[0_24px_100px_rgba(0,0,0,0.65)]"
		>
			<div className="p-5 sm:p-7">
				<div className="flex items-start justify-between gap-4">
					<div>
						<p className="text-xs font-semibold tracking-[0.2em] text-sky-700 uppercase dark:text-sky-300">
							Admin
						</p>
						<h2 id={titleId} className="mt-1.5 text-2xl font-semibold tracking-tight">
							Add employee
						</h2>
						<p
							id={descriptionId}
							className="mt-1.5 text-sm leading-6 text-[var(--text-subtle)]"
						>
							Create an account and assign an operational role and location.
						</p>
					</div>
					<button
						type="button"
						onClick={onClose}
						disabled={createEmployee.isPending}
						aria-label="Close add employee dialog"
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
						<div className="space-y-1.5">
							<label htmlFor={`${formId}-role`} className={labelClass}>
								Role
							</label>
							<select
								ref={roleRef}
								id={`${formId}-role`}
								name="role"
								value={values.role}
								onChange={(event) => handleRoleChange(event.target.value)}
								disabled={createEmployee.isPending}
								aria-invalid={errors.role !== undefined}
								aria-describedby={
									errors.role !== undefined
										? errorId('role')
										: `${formId}-role-help`
								}
								className={selectClass}
								style={selectStyle}
							>
								<option value="">Select a role</option>
								{ASSIGNABLE_EMPLOYEE_ROLES.map((role) => (
									<option key={role} value={role}>
										{EMPLOYEE_ROLE_LABELS[role]} (
										{getAssignableEmployeeCodePrefix(role)})
									</option>
								))}
							</select>
							{errors.role !== undefined ? (
								<p
									id={errorId('role')}
									className="text-sm text-[var(--danger-text)]"
								>
									{errors.role}
								</p>
							) : (
								<p
									id={`${formId}-role-help`}
									className="text-xs leading-5 text-[var(--text-subtle)]"
								>
									{selectedRoleDescription ??
										'Choose the access level for this employee.'}
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<label htmlFor={`${formId}-locationId`} className={labelClass}>
								Primary location{' '}
								{selectedRole !== null && !locationRequired ? (
									<span className="font-normal text-[var(--text-subtle)]">
										(optional)
									</span>
								) : null}
							</label>
							<select
								ref={locationRef}
								id={`${formId}-locationId`}
								name="locationId"
								value={values.locationId}
								onChange={(event) => updateField('locationId', event.target.value)}
								disabled={
									createEmployee.isPending ||
									isLocationsLoading ||
									locationsError !== undefined ||
									locationForbidden
								}
								aria-invalid={errors.locationId !== undefined}
								aria-describedby={
									errors.locationId !== undefined
										? errorId('locationId')
										: `${formId}-location-help`
								}
								className={selectClass}
								style={selectStyle}
							>
								<option value="">
									{locationForbidden
										? 'No location for runner'
										: isLocationsLoading
											? 'Loading locations…'
											: locationsError !== undefined
												? 'Locations unavailable'
												: activeLocations.length === 0
													? selectedRole === null
														? 'Select a role first'
														: 'No matching active locations'
													: locationRequired
														? 'Select a location'
														: 'No location (optional)'}
								</option>
								{!locationForbidden &&
									activeLocations.map((location) => (
										<option key={location.id} value={location.id}>
											{location.name} ({location.code})
										</option>
									))}
							</select>
							{errors.locationId !== undefined ? (
								<p
									id={errorId('locationId')}
									className="text-sm text-[var(--danger-text)]"
								>
									{errors.locationId}
								</p>
							) : null}
							{locationsError !== undefined && !locationForbidden && (
								<div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs leading-5 text-[var(--danger-text)]">
									<span>{locationsError}</span>
									<button
										type="button"
										onClick={onRetryLocations}
										disabled={isLocationsLoading}
										className="font-semibold underline underline-offset-2 focus:outline-none focus:ring-2 focus:ring-sky-500/30 disabled:opacity-60"
									>
										Retry
									</button>
								</div>
							)}
							{locationsError === undefined &&
								!isLocationsLoading &&
								!locationForbidden && (
									<p
										id={`${formId}-location-help`}
										className="text-xs leading-5 text-[var(--text-subtle)]"
									>
										{selectedRole === null
											? 'Select a role to see valid locations.'
											: activeLocations.length === 0
												? 'No active locations match this role. Ask an administrator to configure one.'
												: locationRequired
													? 'Only locations valid for the selected role are shown.'
													: 'Location is optional for this role. Only matching locations are shown.'}
									</p>
								)}
							{locationForbidden && (
								<p
									id={`${formId}-location-help`}
									className="text-xs leading-5 text-[var(--text-subtle)]"
								>
									Runners are not assigned a location.
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<label htmlFor={`${formId}-employeeCodeSuffix`} className={labelClass}>
								Employee code
							</label>
							<div className="flex gap-2">
								<div className="inline-flex min-h-11 min-w-[4.5rem] items-center justify-center rounded-xl border border-[var(--input-border)] bg-[var(--bg-soft)] px-3 text-sm font-semibold tracking-wide text-[var(--text-muted)]">
									{rolePrefix ?? '—'}
								</div>
								<input
									ref={employeeCodeSuffixRef}
									id={`${formId}-employeeCodeSuffix`}
									name="employeeCodeSuffix"
									type="text"
									autoComplete="off"
									autoCapitalize="characters"
									spellCheck={false}
									inputMode="numeric"
									pattern="[0-9]*"
									maxLength={EMPLOYEE_FORM_LIMITS.employeeCodeSuffixMaxLength}
									placeholder={rolePrefix ? '001' : 'Select a role first'}
									value={values.employeeCodeSuffix}
									onChange={(event) =>
										updateField(
											'employeeCodeSuffix',
											normalizeEmployeeCodeSuffix(event.target.value).replace(
												/\D/g,
												'',
											),
										)
									}
									disabled={createEmployee.isPending}
									aria-invalid={errors.employeeCodeSuffix !== undefined}
									aria-describedby={
										errors.employeeCodeSuffix !== undefined
											? errorId('employeeCodeSuffix')
											: `${formId}-employeeCode-help`
									}
									className={inputClass}
								/>
							</div>
							{errors.employeeCodeSuffix !== undefined ? (
								<p
									id={errorId('employeeCodeSuffix')}
									className="text-sm text-[var(--danger-text)]"
								>
									{errors.employeeCodeSuffix}
								</p>
							) : (
								<p
									id={`${formId}-employeeCode-help`}
									className="text-xs leading-5 text-[var(--text-subtle)]"
								>
									{rolePrefix
										? `Prefix ${rolePrefix}- is locked. Enter numbers only (e.g. 001).`
										: 'Select a role to set the employee code prefix.'}
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<label htmlFor={`${formId}-name`} className={labelClass}>
								Full name
							</label>
							<input
								ref={nameRef}
								id={`${formId}-name`}
								name="name"
								type="text"
								autoComplete="name"
								maxLength={EMPLOYEE_FORM_LIMITS.nameMaxLength}
								placeholder="e.g. Priya Sharma"
								value={values.name}
								onChange={(event) => updateField('name', event.target.value)}
								disabled={createEmployee.isPending}
								aria-invalid={errors.name !== undefined}
								aria-describedby={
									errors.name !== undefined ? errorId('name') : undefined
								}
								className={inputClass}
							/>
							{errors.name !== undefined && (
								<p
									id={errorId('name')}
									className="text-sm text-[var(--danger-text)]"
								>
									{errors.name}
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<label htmlFor={`${formId}-email`} className={labelClass}>
								Email
							</label>
							<input
								ref={emailRef}
								id={`${formId}-email`}
								name="email"
								type="email"
								inputMode="email"
								autoComplete="email"
								autoCapitalize="none"
								autoCorrect="off"
								spellCheck={false}
								maxLength={EMPLOYEE_FORM_LIMITS.emailMaxLength}
								placeholder="name@vcm.test"
								value={values.email}
								onChange={(event) => updateField('email', event.target.value)}
								disabled={createEmployee.isPending}
								aria-invalid={errors.email !== undefined}
								aria-describedby={
									errors.email !== undefined ? errorId('email') : undefined
								}
								className={inputClass}
							/>
							{errors.email !== undefined && (
								<p
									id={errorId('email')}
									className="text-sm text-[var(--danger-text)]"
								>
									{errors.email}
								</p>
							)}
						</div>

						<div className="space-y-1.5">
							<label htmlFor={`${formId}-phone`} className={labelClass}>
								Phone{' '}
								<span className="font-normal text-[var(--text-subtle)]">
									(optional)
								</span>
							</label>
							<input
								ref={phoneRef}
								id={`${formId}-phone`}
								name="phone"
								type="tel"
								inputMode="tel"
								autoComplete="tel"
								maxLength={EMPLOYEE_FORM_LIMITS.phoneMaxLength}
								placeholder="+91 98765 43210"
								value={values.phone}
								onChange={(event) => updateField('phone', event.target.value)}
								disabled={createEmployee.isPending}
								aria-invalid={errors.phone !== undefined}
								aria-describedby={
									errors.phone !== undefined ? errorId('phone') : undefined
								}
								className={inputClass}
							/>
							{errors.phone !== undefined && (
								<p
									id={errorId('phone')}
									className="text-sm text-[var(--danger-text)]"
								>
									{errors.phone}
								</p>
							)}
						</div>
					</div>

					<div className="space-y-1.5">
						<label htmlFor={`${formId}-password`} className={labelClass}>
							Temporary password
						</label>
						<div className="relative">
							<input
								ref={passwordRef}
								id={`${formId}-password`}
								name="password"
								type={showPassword ? 'text' : 'password'}
								autoComplete="new-password"
								autoCapitalize="none"
								autoCorrect="off"
								spellCheck={false}
								maxLength={EMPLOYEE_FORM_LIMITS.passwordMaxLength}
								placeholder={`${EMPLOYEE_FORM_LIMITS.passwordMinLength}–${EMPLOYEE_FORM_LIMITS.passwordMaxLength} characters`}
								value={values.password}
								onChange={(event) => updateField('password', event.target.value)}
								disabled={createEmployee.isPending}
								aria-invalid={errors.password !== undefined}
								aria-describedby={
									errors.password !== undefined
										? errorId('password')
										: `${formId}-password-help`
								}
								className={`${inputClass} pr-20`}
							/>
							<button
								type="button"
								onClick={() => setShowPassword((visible) => !visible)}
								disabled={createEmployee.isPending}
								aria-label={showPassword ? 'Hide password' : 'Show password'}
								className="absolute inset-y-1.5 right-1.5 rounded-lg px-3 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--bg-soft)] hover:text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-sky-500/30 disabled:cursor-not-allowed disabled:opacity-60"
							>
								{showPassword ? 'Hide' : 'Show'}
							</button>
						</div>
						{errors.password !== undefined ? (
							<p
								id={errorId('password')}
								className="text-sm text-[var(--danger-text)]"
							>
								{errors.password}
							</p>
						) : (
							<p
								id={`${formId}-password-help`}
								className="text-xs text-[var(--text-subtle)]"
							>
								Share this password with the employee through a secure channel.
							</p>
						)}
					</div>

					<div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:justify-end">
						<button
							type="button"
							onClick={onClose}
							disabled={createEmployee.isPending}
							className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={isSubmitDisabled}
							aria-busy={createEmployee.isPending}
							className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 text-sm font-semibold text-[var(--accent-text)] shadow-lg shadow-sky-500/15 transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{createEmployee.isPending && (
								<span
									aria-hidden="true"
									className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--accent-text)]/20 border-t-[var(--accent-text)]"
								/>
							)}
							{createEmployee.isPending ? 'Creating employee…' : 'Create employee'}
						</button>
					</div>
				</form>
			</div>
		</dialog>
	);
}
