import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client.ts';

function shouldRetry(failureCount: number, error: Error): boolean {
	if (error instanceof ApiError) {
		if (error.kind === 'aborted' || error.kind === 'invalid-response') {
			return false;
		}
		// Authentication, authorization, and validation failures will not
		// improve by replaying the same request.
		if (error.kind === 'http' && error.status !== undefined && error.status < 500) {
			return false;
		}
	}
	return failureCount < 1;
}

export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			retry: shouldRetry,
			staleTime: 30_000,
		},
	},
});
