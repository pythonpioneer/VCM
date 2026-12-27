import { useSyncExternalStore } from 'react';
import {
	type AuthSessionState,
	getAuthSessionSnapshot,
	subscribeAuthSession,
} from '../auth-session';

export function useAuthSession(): AuthSessionState {
	return useSyncExternalStore(
		subscribeAuthSession,
		getAuthSessionSnapshot,
		getAuthSessionSnapshot,
	);
}
