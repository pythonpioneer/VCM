import { createBrowserRouter } from 'react-router';
import { HomePage } from '@/pages/home.tsx';

export const router = createBrowserRouter([
	{
		path: '/',
		element: <HomePage />,
	},
]);
