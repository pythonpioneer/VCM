import {
	canAccessCustody,
	canViewVehicles,
	EMPLOYEE_ROLE_LABELS,
	getLandingRoute,
} from '@vcm/shared/contracts';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { ThemeToggle } from '@/components/theme-toggle.tsx';
import { logoutWebSession } from '@/features/auth/auth-session.ts';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { ApiError } from '@/lib/api-client.ts';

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

function MenuIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className="h-5 w-5"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
		>
			<path d="M4 7h16M4 12h16M4 17h16" />
		</svg>
	);
}

function CloseIcon() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			className="h-5 w-5"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.8"
			strokeLinecap="round"
		>
			<path d="M6 6 18 18M18 6 6 18" />
		</svg>
	);
}

function drawerNavClass({ isActive }: { isActive: boolean }) {
	return `flex min-h-11 items-center justify-between gap-3 rounded-xl px-4 text-sm font-semibold transition focus:outline-none focus:ring-4 focus:ring-sky-500/20 ${
		isActive
			? 'bg-[var(--bg-soft)] text-[var(--text)]'
			: 'text-[var(--text-muted)] hover:bg-[var(--bg-soft)] hover:text-[var(--text)]'
	}`;
}

function profileLinkClass({ isActive }: { isActive: boolean }) {
	return `ml-auto inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-sky-500/20 ${
		isActive
			? 'bg-[var(--accent)] text-[var(--accent-text)] ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]'
			: 'bg-[var(--bg-soft)] text-[var(--text)] ring-1 ring-[var(--border)] hover:bg-[var(--surface-solid)]'
	}`;
}

export function AppShell() {
	const session = useAuthSession();
	const location = useLocation();
	const [isMenuOpen, setIsMenuOpen] = useState(false);
	const [isSigningOut, setIsSigningOut] = useState(false);
	const [signOutError, setSignOutError] = useState<string | undefined>(undefined);
	const closeButtonRef = useRef<HTMLButtonElement>(null);
	const employee = session.employee;

	// Close the drawer whenever navigation happens (including browser back/forward).
	// biome-ignore lint/correctness/useExhaustiveDependencies: location.pathname is the trigger to reset drawer state.
	useEffect(() => {
		setIsMenuOpen(false);
		setSignOutError(undefined);
	}, [location.pathname]);

	useEffect(() => {
		if (!isMenuOpen) {
			return;
		}
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		closeButtonRef.current?.focus();
		return () => {
			document.body.style.overflow = previousOverflow;
		};
	}, [isMenuOpen]);

	useEffect(() => {
		if (!isMenuOpen) {
			return;
		}
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === 'Escape' && !isSigningOut) {
				setIsMenuOpen(false);
			}
		};
		globalThis.addEventListener('keydown', handleKeyDown);
		return () => {
			globalThis.removeEventListener('keydown', handleKeyDown);
		};
	}, [isMenuOpen, isSigningOut]);

	if (employee === null) {
		return null;
	}

	const landingRoute = getLandingRoute(employee.role);
	const canVehicles = canViewVehicles(employee.role);
	const canCustody = canAccessCustody(employee.role);
	const navItems = [
		...(landingRoute === '/employees' ? [{ to: '/employees', label: 'Employees' }] : []),
		...(canVehicles ? [{ to: '/vehicles', label: 'Vehicles' }] : []),
		{ to: '/locations', label: 'Locations' },
		...(canCustody ? [{ to: '/custody', label: 'Custody' }] : []),
		{ to: '/profile', label: 'Profile' },
	];
	const initials = getInitials(employee.name);

	function openMenu() {
		setSignOutError(undefined);
		setIsMenuOpen(true);
	}

	function closeMenu() {
		if (!isSigningOut) {
			setIsMenuOpen(false);
		}
	}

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
				<div className="mx-auto flex min-h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
					<button
						type="button"
						onClick={openMenu}
						aria-label="Open navigation menu"
						aria-expanded={isMenuOpen}
						aria-controls="app-navigation-drawer"
						className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] transition hover:bg-[var(--bg-soft)] hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						<MenuIcon />
					</button>

					<Link
						to={landingRoute}
						className="flex min-w-0 items-center gap-3 rounded-xl focus:outline-none focus:ring-4 focus:ring-sky-500/20"
					>
						<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--accent-text)] shadow-lg shadow-sky-500/15">
							VCM
						</span>
						<span className="hidden min-w-0 sm:block">
							<span className="block truncate text-sm font-semibold tracking-tight">
								Vehicle Custody
							</span>
							<span className="block truncate text-xs text-[var(--text-subtle)]">
								Operations workspace
							</span>
						</span>
					</Link>

					<NavLink
						to="/profile"
						aria-label="Open profile"
						title="Profile"
						className={profileLinkClass}
					>
						{initials}
					</NavLink>
				</div>
			</header>

			<main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
				<Outlet />
			</main>

			{isMenuOpen && (
				<div className="fixed inset-0 z-50 flex">
					<button
						type="button"
						aria-label="Close navigation menu"
						tabIndex={-1}
						onClick={closeMenu}
						disabled={isSigningOut}
						className="absolute inset-0 cursor-default bg-slate-950/45 backdrop-blur-sm"
					/>
					<aside
						id="app-navigation-drawer"
						role="dialog"
						aria-modal="true"
						aria-label="Navigation menu"
						className="relative flex h-dvh w-[min(20rem,88vw)] flex-col border-r border-[var(--border)] bg-[var(--surface-solid)] shadow-2xl"
					>
						<div className="flex items-center gap-3 border-b border-[var(--border)] px-5 py-4">
							<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-[11px] font-bold tracking-wide text-[var(--accent-text)]">
								VCM
							</span>
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm font-semibold text-[var(--text)]">
									Vehicle Custody
								</p>
								<p className="truncate text-xs text-[var(--text-subtle)]">
									Operations workspace
								</p>
							</div>
							<button
								ref={closeButtonRef}
								type="button"
								onClick={closeMenu}
								disabled={isSigningOut}
								aria-label="Close navigation menu"
								className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-subtle)] transition hover:bg-[var(--bg-soft)] hover:text-[var(--text)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-50"
							>
								<CloseIcon />
							</button>
						</div>

						<div className="border-b border-[var(--border)] px-5 py-4">
							<div className="flex items-center gap-3">
								<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-soft)] text-sm font-bold text-[var(--text)] ring-1 ring-[var(--border)]">
									{initials}
								</span>
								<div className="min-w-0">
									<p className="truncate text-sm font-semibold text-[var(--text)]">
										{employee.name}
									</p>
									<p className="mt-0.5 truncate text-xs text-[var(--text-subtle)]">
										{EMPLOYEE_ROLE_LABELS[employee.role]}
									</p>
								</div>
							</div>
						</div>

						<nav
							aria-label="Primary navigation"
							className="flex-1 overflow-y-auto px-3 py-4"
						>
							<p className="px-3 pb-2 text-[11px] font-semibold tracking-[0.18em] text-[var(--text-subtle)] uppercase">
								Workspace
							</p>
							<div className="space-y-1">
								{navItems.map((item) => (
									<NavLink
										key={item.to}
										to={item.to}
										onClick={closeMenu}
										className={drawerNavClass}
									>
										{({ isActive }) => (
											<>
												<span>{item.label}</span>
												{isActive && (
													<span
														aria-hidden="true"
														className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]"
													/>
												)}
											</>
										)}
									</NavLink>
								))}
							</div>
						</nav>

						<div className="space-y-3 border-t border-[var(--border)] p-4">
							<div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-soft)] px-4 py-2.5">
								<span className="text-[11px] font-semibold tracking-[0.14em] text-[var(--text-subtle)] uppercase">
									Appearance
								</span>
								<ThemeToggle />
							</div>

							{signOutError !== undefined && (
								<p
									role="alert"
									className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs leading-5 text-[var(--danger-text)]"
								>
									{signOutError}
								</p>
							)}

							<button
								type="button"
								onClick={() => {
									handleSignOut().catch(() => undefined);
								}}
								disabled={isSigningOut}
								aria-busy={isSigningOut}
								className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-solid)] px-4 text-sm font-semibold text-[var(--danger-text)] transition hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] focus:outline-none focus:ring-4 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60"
							>
								{isSigningOut && (
									<span
										aria-hidden="true"
										className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
									/>
								)}
								{isSigningOut ? 'Signing out…' : 'Sign out'}
							</button>
						</div>
					</aside>
				</div>
			)}
		</div>
	);
}
