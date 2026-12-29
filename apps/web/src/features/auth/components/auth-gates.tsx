import {
	canAccessCustody,
	canDispatchCustody,
	canDropoffVehicle,
	canPickupVehicle,
	canReadVehicleHistory,
	canReceiveCustody,
	canViewEmployees,
	canViewVehicles,
	type EmployeeRole,
	getLandingRoute,
} from '@vcm/shared/contracts';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router';
import { retryWebSessionBootstrap } from '../auth-session.ts';
import { useAuthSession } from '../hooks/use-auth-session.ts';

export function SessionLoadingScreen({ label = 'Restoring your session…' }: { label?: string }) {
	return (
		<main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-[var(--bg)] px-6 text-center text-[var(--text)]">
			<span
				aria-hidden="true"
				className="h-8 w-8 animate-spin rounded-full border-2 border-sky-500/20 border-t-sky-500"
			/>
			<p role="status" className="text-sm text-[var(--text-muted)]">
				{label}
			</p>
		</main>
	);
}

export function SessionRestoreErrorScreen({
	message,
	onRetry,
}: {
	message: string;
	onRetry: () => void;
}) {
	return (
		<main className="flex min-h-dvh items-center justify-center bg-[var(--bg)] px-4 py-10 text-[var(--text)]">
			<div className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-[0_20px_80px_rgba(15,23,42,0.10)] sm:p-8 dark:shadow-[0_20px_80px_rgba(0,0,0,0.45)]">
				<h1 className="text-xl font-semibold tracking-tight">
					Session could not be restored
				</h1>
				<p role="alert" className="mt-3 text-sm leading-6 text-[var(--text-muted)]">
					{message}
				</p>
				<button
					type="button"
					onClick={onRetry}
					className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-[var(--accent-text)] transition hover:bg-[var(--accent-hover)] focus:outline-none focus:ring-4 focus:ring-sky-500/20"
				>
					Try again
				</button>
			</div>
		</main>
	);
}

export function RequireAuth({ children }: { children: ReactNode }) {
	const session = useAuthSession();

	if (session.status === 'loading') {
		return <SessionLoadingScreen />;
	}
	if (session.status === 'error') {
		return (
			<SessionRestoreErrorScreen
				message={session.error ?? 'Unable to restore your session right now.'}
				onRetry={() => {
					retryWebSessionBootstrap().catch(() => undefined);
				}}
			/>
		);
	}
	if (session.status !== 'authenticated' || session.employee === null) {
		return <Navigate to="/login" replace />;
	}
	return children;
}

export function RequireEmployeeDirectory({ children }: { children: ReactNode }) {
	const session = useAuthSession();

	if (session.status !== 'authenticated' || session.employee === null) {
		return <Navigate to="/login" replace />;
	}
	if (!canViewEmployees(session.employee.role)) {
		return <Navigate to={getLandingRoute(session.employee.role)} replace />;
	}
	return children;
}

export function RequireVehicleAccess({ children }: { children: ReactNode }) {
	const session = useAuthSession();

	if (session.status !== 'authenticated' || session.employee === null) {
		return <Navigate to="/login" replace />;
	}
	if (!canViewVehicles(session.employee.role)) {
		return <Navigate to={getLandingRoute(session.employee.role)} replace />;
	}
	return children;
}

export function RequireVehicleHistoryAccess({ children }: { children: ReactNode }) {
	const session = useAuthSession();

	if (session.status !== 'authenticated' || session.employee === null) {
		return <Navigate to="/login" replace />;
	}
	if (!canReadVehicleHistory(session.employee.role)) {
		return <Navigate to={getLandingRoute(session.employee.role)} replace />;
	}
	return children;
}

function RequireCustodyRole({
	children,
	canAccess,
}: {
	children: ReactNode;
	canAccess: (role: EmployeeRole) => boolean;
}) {
	const session = useAuthSession();

	if (session.status !== 'authenticated' || session.employee === null) {
		return <Navigate to="/login" replace />;
	}
	if (!canAccess(session.employee.role)) {
		return <Navigate to={getLandingRoute(session.employee.role)} replace />;
	}
	return children;
}

export function RequireCustodyAccess({ children }: { children: ReactNode }) {
	return <RequireCustodyRole canAccess={canAccessCustody}>{children}</RequireCustodyRole>;
}

export function RequireCustodyDispatch({ children }: { children: ReactNode }) {
	return <RequireCustodyRole canAccess={canDispatchCustody}>{children}</RequireCustodyRole>;
}

export function RequireCustodyReceive({ children }: { children: ReactNode }) {
	return <RequireCustodyRole canAccess={canReceiveCustody}>{children}</RequireCustodyRole>;
}

export function RequireCustodyPickup({ children }: { children: ReactNode }) {
	return <RequireCustodyRole canAccess={canPickupVehicle}>{children}</RequireCustodyRole>;
}

export function RequireCustodyDropoff({ children }: { children: ReactNode }) {
	return <RequireCustodyRole canAccess={canDropoffVehicle}>{children}</RequireCustodyRole>;
}
