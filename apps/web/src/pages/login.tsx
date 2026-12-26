import { useNavigate } from 'react-router';
import { ThemeToggle } from '@/components/theme-toggle.tsx';
import { LoginForm } from '@/features/auth/components/login-form.tsx';

export function LoginPage() {
	const navigate = useNavigate();

	return (
		<main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[var(--bg)] px-4 py-10 text-[var(--text)] sm:px-6">
			<div
				aria-hidden="true"
				className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.14),transparent_32%),radial-gradient(circle_at_80%_20%,rgba(59,130,246,0.10),transparent_24%)] dark:bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.18),transparent_32%),radial-gradient(circle_at_80%_20%,rgba(59,130,246,0.12),transparent_24%)]"
			/>
			<div
				aria-hidden="true"
				className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-sky-500/10 blur-3xl"
			/>
			<div className="absolute top-4 right-4 sm:top-6 sm:right-6">
				<ThemeToggle />
			</div>
			<div className="relative w-full max-w-md">
				<div className="mb-8 text-center">
					<p className="inline-flex items-center rounded-full border border-sky-500/20 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-sky-700 dark:text-sky-200/90">
						VCM Platform
					</p>
					<h2 className="mt-5 text-4xl font-semibold tracking-tight text-[var(--text)]">
						Welcome back
					</h2>
					<p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
						Manage vehicle custody, transfers, and operations securely.
					</p>
				</div>

				<div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[0_20px_80px_rgba(15,23,42,0.10)] backdrop-blur-xl dark:shadow-[0_20px_80px_rgba(0,0,0,0.45)] sm:p-8">
					<LoginForm onSuccess={() => navigate('/home', { replace: true })} />
				</div>

				<p className="mt-6 text-center text-xs text-[var(--text-subtle)]">
					© 2026 VCM. Internal operations access.
				</p>
			</div>
		</main>
	);
}
