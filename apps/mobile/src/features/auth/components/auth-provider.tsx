import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { bootstrapMobileSession } from '../auth-session';

/**
 * Starts native session restoration once for the whole application tree. The
 * module-level single-flight promise keeps repeated effect runs from issuing
 * two rotating refresh requests.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
	useEffect(() => {
		bootstrapMobileSession().catch(() => undefined);
	}, []);

	return children;
}
