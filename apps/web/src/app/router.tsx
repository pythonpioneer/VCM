import { createBrowserRouter, Navigate } from 'react-router';
import { HomePage } from '@/pages/home.tsx';
import { LoginPage } from '@/pages/login.tsx';

export const router = createBrowserRouter([
	{
		path: '/',
		element: <Navigate to="/login" replace />,
	},
	{
		path: '/login',
		element: <LoginPage />,
	},
	{
		path: '/home',
		element: <HomePage />,
	},
]);
