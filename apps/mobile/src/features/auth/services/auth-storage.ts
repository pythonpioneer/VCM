import {
	deleteItemAsync,
	type SecureStoreOptions,
	setItemAsync,
	WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} from 'expo-secure-store';
import { Platform } from 'react-native';
import type { LoginResponse } from '../types';

const ACCESS_TOKEN_KEY = 'vcm_access_token';
const REFRESH_TOKEN_KEY = 'vcm_refresh_token';

// Tokens stay on this device and are never synced through backups or iCloud.
const STORE_OPTIONS: SecureStoreOptions = {
	keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export class AuthStorageError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'AuthStorageError';
	}
}

/**
 * Persists the session tokens in the platform keystore. Expo's web target has
 * no native secure store, so persistence is skipped there until a web session
 * strategy is defined.
 */
export async function saveSessionTokens(
	session: Pick<LoginResponse, 'accessToken' | 'refreshToken'>,
): Promise<void> {
	if (Platform.OS === 'web') {
		return;
	}

	try {
		await setItemAsync(ACCESS_TOKEN_KEY, session.accessToken, STORE_OPTIONS);
		await setItemAsync(REFRESH_TOKEN_KEY, session.refreshToken, STORE_OPTIONS);
	} catch {
		// Avoid leaving a half-written session that would hydrate inconsistently.
		try {
			await deleteItemAsync(ACCESS_TOKEN_KEY, STORE_OPTIONS);
		} catch {
			// The original storage failure below is the actionable error.
		}
		throw new AuthStorageError('Unable to save the session securely on this device.');
	}
}
