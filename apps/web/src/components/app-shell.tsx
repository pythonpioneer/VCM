import { EMPLOYEE_ROLE_LABELS, getLandingRoute } from '@vcm/shared/contracts';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { ThemeToggle } from '@/components/theme-toggle.tsx';
import { logoutWebSession } from '@/features/auth/auth-session.ts';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { ApiError } from '@/lib/api-client.ts';

function getLogoutErrorMessage(error: unknown): string {
	if (error instanceof ApiError) {
		if (error.kind === 'timeout') {
			return 'Signing out timed out. Check your connection and try again.';
		}
		if (error.kind === 'network') {
			return 'Unable to reach the server to sign out. Check your connection and try again.';
		}
		if (error.status !== undefined && error.status >= 500) {
			return 'The server is unavailable right now. Please try signing out again shortly.';
		}
	}
	return 'Unable to sign out right now. Please try again.';
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
	`inline-flex min-h-10 items-center rounded-full px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-500/20 ${
		isActive
			? 'bg-[var(--surface-solid)] text-[var(--text)] shadow-sm'
			: 'text-[var(--text-muted)] hover:text-[var(--text)]'
	}`;

export function AppShell() {
	const session = useAuthSession();
	const [isSigningOut, setIsSigningOut] = useState(false);
	const [signOutError, setSignOutError] = useState<string | undefined>(undefined);
	const employee = session.employee;

	if (employee === null) {
		return null;
	}

	const landingRoute = getLandingRoute(employee.role);
	const navItems = [
		...(landingRoute === '/employees' ? [{ to: '/employees', label: 'Employees' }] : []),
		{ to: '/profile', label: 'Profile' },
	];

	async function handleSignOut() {
		if (isSigningOut) {
			return;
		}
		setIsSigningOut(true);
		setSignOutError(undefined);
		try {
			await logoutWebSession();
		} catch (error) {
			setSignOutError(getLogoutErrorMessage(error));
		} finally {
			setIsSigningOut(false);
		}
	}

	return (
		<div className="flex min-h-dvh flex-col bg-[var(--bg)] text-[var(--text)]">
			<header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)] backdrop-blur-xl">
				<div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-6">
					<Link
						to={landingRoute}
						className="mr-auto flex items-center gap-3 rounded-xl focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						<span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent)] text-xs font-bold tracking-wide text-[var(--accent-text)] shadow-lg shadow-sky-500/15">
							VCM
						</span>
						<span className="hidden sm:block">
							<span className="block text-sm font-semibold tracking-tight">
								Vehicle Custody
							</span>
							<span className="block text-xs text-[var(--text-subtle)]">
								Operations workspace
							</span>
						</span>
					</Link>

					<div className="hidden text-right md:block">
						<p className="text-sm font-medium text-[var(--text)]">{employee.name}</p>
						<p className="text-xs text-[var(--text-subtle)]">
							{EMPLOYEE_ROLE_LABELS[employee.role]}
						</p>
					</div>

					<ThemeToggle />

					<button
						type="button"
						onClick={() => {
							handleSignOut().catch(() => undefined);
						}}
						disabled={isSigningOut}
						aria-busy={isSigningOut}
						className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--text-muted)] transition hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
					>
						{isSigningOut ? 'Signing out…' : 'Sign out'}
					</button>
				</div>

				{signOutError !== undefined && (
					<div
						role="alert"
						className="mx-auto mb-3 max-w-6xl px-4 text-sm text-[var(--danger-text)] sm:px-6"
					>
						<div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2.5">
							{signOutError}
						</div>
					</div>
				)}

				<div className="mx-auto flex max-w-6xl items-center gap-3 px-4 pb-3 sm:px-6">
					<nav
						aria-label="Primary navigation"
						className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--bg-soft)] p-1"
					>
						{navItems.map((item) => (
							<NavLink key={item.to} to={item.to} className={navLinkClass}>
								{item.label}
							</NavLink>
						))}
					</nav>
					<p className="ml-auto truncate text-xs text-[var(--text-subtle)] md:hidden">
						{employee.name}
					</p>
				</div>
			</header>

			<main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
				<Outlet />
			</main>
		</div>
	);
}
