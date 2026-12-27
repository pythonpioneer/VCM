import { getLandingRoute } from '@vcm/shared/contracts';
import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '@/components/app-shell.tsx';
import {
	RequireAuth,
	RequireEmployeeDirectory,
	RequireVehicleAccess,
} from '@/features/auth/components/auth-gates.tsx';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { EmployeesPage } from '@/pages/employees.tsx';
import { LoginPage } from '@/pages/login.tsx';
import { ProfilePage } from '@/pages/profile.tsx';
import { VehiclesPage } from '@/pages/vehicles.tsx';

function LandingRedirect() {
	const session = useAuthSession();
	if (session.employee === null) {
		return <Navigate to="/login" replace />;
	}
	return <Navigate to={getLandingRoute(session.employee.role)} replace />;
}

export const router = createBrowserRouter([
	{
		path: '/login',
		element: <LoginPage />,
	},
	{
		element: (
			<RequireAuth>
				<AppShell />
			</RequireAuth>
		),
		children: [
			{
				path: '/',
				element: <LandingRedirect />,
			},
			{
				path: '/home',
				element: <LandingRedirect />,
			},
			{
				path: '/employees',
				element: (
					<RequireEmployeeDirectory>
						<EmployeesPage />
					</RequireEmployeeDirectory>
				),
			},
			{
				path: '/vehicles',
				element: (
					<RequireVehicleAccess>
						<VehiclesPage />
					</RequireVehicleAccess>
				),
			},
			{
				path: '/profile',
				element: <ProfilePage />,
			},
			{
				path: '*',
				element: <Navigate to="/" replace />,
			},
		],
	},
]);
