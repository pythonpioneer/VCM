import { getLandingRoute } from '@vcm/shared/contracts';
import { createBrowserRouter, Navigate } from 'react-router';
import { AppShell } from '@/components/app-shell.tsx';
import {
	RequireAuth,
	RequireCustodyAccess,
	RequireCustodyDispatch,
	RequireCustodyDropoff,
	RequireCustodyPickup,
	RequireCustodyReceive,
	RequireEmployeeDirectory,
	RequireVehicleAccess,
	RequireVehicleHistoryAccess,
} from '@/features/auth/components/auth-gates.tsx';
import { useAuthSession } from '@/features/auth/hooks/use-auth-session.ts';
import { CustodyPage } from '@/pages/custody.tsx';
import { CustodyDispatchPage } from '@/pages/custody-dispatch.tsx';
import { CustodyDropoffPage } from '@/pages/custody-dropoff.tsx';
import { CustodyPickupPage } from '@/pages/custody-pickup.tsx';
import { CustodyReceivePage } from '@/pages/custody-receive.tsx';
import { EmployeesPage } from '@/pages/employees.tsx';
import { LocationsPage } from '@/pages/locations.tsx';
import { LoginPage } from '@/pages/login.tsx';
import { ProfilePage } from '@/pages/profile.tsx';
import { VehicleHistoryPage } from '@/pages/vehicle-history.tsx';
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
				path: '/vehicles/history',
				element: (
					<RequireVehicleHistoryAccess>
						<VehicleHistoryPage />
					</RequireVehicleHistoryAccess>
				),
			},
			{
				path: '/locations',
				element: <LocationsPage />,
			},
			{
				path: '/custody',
				element: (
					<RequireCustodyAccess>
						<CustodyPage />
					</RequireCustodyAccess>
				),
			},
			{
				path: '/custody/dispatch',
				element: (
					<RequireCustodyDispatch>
						<CustodyDispatchPage />
					</RequireCustodyDispatch>
				),
			},
			{
				path: '/custody/pickup',
				element: (
					<RequireCustodyPickup>
						<CustodyPickupPage />
					</RequireCustodyPickup>
				),
			},
			{
				path: '/custody/dropoff',
				element: (
					<RequireCustodyDropoff>
						<CustodyDropoffPage />
					</RequireCustodyDropoff>
				),
			},
			{
				path: '/custody/receive',
				element: (
					<RequireCustodyReceive>
						<CustodyReceivePage />
					</RequireCustodyReceive>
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
