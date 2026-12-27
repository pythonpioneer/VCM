import { type ReactNode, useEffect } from 'react';
import { bootstrapWebSession } from '../auth-session.ts';

/**
 * Starts session restoration once for the authenticated application tree.
 * The module-level single-flight promise keeps React Strict Mode's double
 * effect invocation from issuing two rotating refresh requests.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
	useEffect(() => {
		bootstrapWebSession().catch(() => undefined);
	}, []);

	return children;
}
