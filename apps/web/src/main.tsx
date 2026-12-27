import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { queryClient } from '@/app/query-client.ts';
import App from '@/app.tsx';
import { AuthProvider } from '@/features/auth/components/auth-provider.tsx';
import '@/index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
	throw new Error('Root element #root was not found');
}

createRoot(rootElement).render(
	<StrictMode>
		<QueryClientProvider client={queryClient}>
			<AuthProvider>
				<App />
			</AuthProvider>
		</QueryClientProvider>
	</StrictMode>,
);
