import type { FormEvent } from 'react';
import { useId, useRef, useState } from 'react';
import { getLoginErrorMessage } from '../auth.service.ts';
import { useLogin } from '../hooks/use-login.ts';
import type { LoginFieldErrors } from '../types.ts';
import { hasFieldErrors, validateLoginInput } from '../validation.ts';

interface LoginFormProps {
	onSuccess: () => void;
}

export function LoginForm({ onSuccess }: LoginFormProps) {
	const [identifier, setIdentifier] = useState('');
	const [password, setPassword] = useState('');
	const [showPassword, setShowPassword] = useState(false);
	const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
	const [submitError, setSubmitError] = useState<string | undefined>(undefined);
	const identifierInputRef = useRef<HTMLInputElement>(null);
	const passwordInputRef = useRef<HTMLInputElement>(null);
	const login = useLogin();
	const formId = useId();
	const identifierErrorId = `${formId}-identifier-error`;
	const passwordErrorId = `${formId}-password-error`;

	function clearFieldError(field: keyof LoginFieldErrors) {
		setSubmitError(undefined);
		setFieldErrors((current) => {
			if (current[field] === undefined) {
				return current;
			}
			const next = { ...current };
			delete next[field];
			return next;
		});
	}

	function handleIdentifierChange(value: string) {
		setIdentifier(value);
		clearFieldError('identifier');
	}

	function handlePasswordChange(value: string) {
		setPassword(value);
		clearFieldError('password');
	}

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (login.isPending) {
			return;
		}

		setSubmitError(undefined);
		const errors = validateLoginInput({ identifier, password });
		setFieldErrors(errors);
		if (hasFieldErrors(errors)) {
			if (errors.identifier !== undefined) {
				identifierInputRef.current?.focus();
			} else {
				passwordInputRef.current?.focus();
			}
			return;
		}

		login.mutate(
			{ identifier, password },
			{
				onSuccess: () => {
					onSuccess();
				},
				onError: (error) => {
					setSubmitError(getLoginErrorMessage(error));
				},
			},
		);
	}

	return (
		<form
			noValidate
			aria-labelledby={`${formId}-title`}
			onSubmit={handleSubmit}
			className="space-y-6"
		>
			<div className="space-y-2">
				<h1
					id={`${formId}-title`}
					className="text-2xl font-semibold tracking-tight text-slate-50"
				>
					Sign in to your account
				</h1>
				<p className="text-sm leading-6 text-slate-400">
					Enter your credentials to access the VCM workspace.
				</p>
			</div>

			{submitError !== undefined && (
				<div
					role="alert"
					className="rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm leading-5 text-red-200"
				>
					{submitError}
				</div>
			)}

			<div className="space-y-1.5">
				<label
					htmlFor={`${formId}-identifier`}
					className="block text-sm font-medium text-slate-300"
				>
					Email, employee code, or phone
				</label>
				<input
					ref={identifierInputRef}
					id={`${formId}-identifier`}
					name="identifier"
					type="text"
					inputMode="email"
					autoComplete="username"
					autoCapitalize="none"
					autoCorrect="off"
					spellCheck={false}
					placeholder="e.g. WH-001 or you@vcm.test"
					value={identifier}
					onChange={(event) => handleIdentifierChange(event.target.value)}
					disabled={login.isPending}
					aria-invalid={fieldErrors.identifier !== undefined}
					aria-describedby={
						fieldErrors.identifier !== undefined ? identifierErrorId : undefined
					}
					className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 shadow-sm outline-none transition focus:border-sky-400/60 focus:ring-4 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60"
				/>
				{fieldErrors.identifier !== undefined && (
					<p id={identifierErrorId} className="text-sm text-red-300">
						{fieldErrors.identifier}
					</p>
				)}
			</div>

			<div className="space-y-1.5">
				<label
					htmlFor={`${formId}-password`}
					className="block text-sm font-medium text-slate-300"
				>
					Password
				</label>
				<div className="relative">
					<input
						ref={passwordInputRef}
						id={`${formId}-password`}
						name="password"
						type={showPassword ? 'text' : 'password'}
						autoComplete="current-password"
						autoCapitalize="none"
						autoCorrect="off"
						spellCheck={false}
						placeholder="Enter your password"
						value={password}
						onChange={(event) => handlePasswordChange(event.target.value)}
						disabled={login.isPending}
						aria-invalid={fieldErrors.password !== undefined}
						aria-describedby={
							fieldErrors.password !== undefined ? passwordErrorId : undefined
						}
						className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-4 py-3 pr-16 text-sm text-slate-100 placeholder:text-slate-500 shadow-sm outline-none transition focus:border-sky-400/60 focus:ring-4 focus:ring-sky-500/10 disabled:cursor-not-allowed disabled:opacity-60"
					/>
					<button
						type="button"
						onClick={() => setShowPassword((visible) => !visible)}
						disabled={login.isPending}
						aria-label={showPassword ? 'Hide password' : 'Show password'}
						className="absolute inset-y-1.5 right-1.5 rounded-lg px-3 text-xs font-semibold text-slate-300 transition hover:bg-white/5 hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30 disabled:cursor-not-allowed disabled:opacity-60"
					>
						{showPassword ? 'Hide' : 'Show'}
					</button>
				</div>
				{fieldErrors.password !== undefined && (
					<p id={passwordErrorId} className="text-sm text-red-300">
						{fieldErrors.password}
					</p>
				)}
			</div>

			<button
				type="submit"
				disabled={login.isPending}
				aria-busy={login.isPending}
				className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-400 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:bg-sky-300 focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
			>
				{login.isPending && (
					<span
						aria-hidden="true"
						className="h-4 w-4 animate-spin rounded-full border-2 border-slate-950/20 border-t-slate-950"
					/>
				)}
				{login.isPending ? 'Signing in…' : 'Sign in'}
			</button>

			<p className="border-t border-white/10 pt-5 text-center text-xs leading-5 text-slate-500">
				Access is limited to authorized VCM employees.
			</p>
		</form>
	);
}
