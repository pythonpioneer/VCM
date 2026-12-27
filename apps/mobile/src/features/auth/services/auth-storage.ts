import {
	deleteItemAsync,
	getItemAsync,
	type SecureStoreOptions,
	setItemAsync,
	WHEN_UNLOCKED_THIS_DEVICE_ONLY,
} from 'expo-secure-store';
import { Platform } from 'react-native';
import type { AuthEmployee, LoginResponse } from '../types';
import { isAuthEmployee } from './auth.service';

const SESSION_STORAGE_KEY = 'vcm_session';
const SESSION_VERSION = 1;

// The session lives on this device only and is never synced through backups.
const STORE_OPTIONS: SecureStoreOptions = {
	keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export interface StoredSession {
	version: typeof SESSION_VERSION;
	accessToken: string;
	refreshToken: string;
	employee: AuthEmployee;
	expiresAt: number;
}

export class AuthStorageError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'AuthStorageError';
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseStoredSession(value: unknown): StoredSession | null {
	if (
		!isRecord(value) ||
		value.version !== SESSION_VERSION ||
		typeof value.accessToken !== 'string' ||
		value.accessToken.length === 0 ||
		typeof value.refreshToken !== 'string' ||
		value.refreshToken.length === 0 ||
		typeof value.expiresAt !== 'number' ||
		!Number.isFinite(value.expiresAt) ||
		value.expiresAt <= 0 ||
		!isAuthEmployee(value.employee)
	) {
		return null;
	}

	return {
		version: SESSION_VERSION,
		accessToken: value.accessToken,
		refreshToken: value.refreshToken,
		employee: value.employee,
		expiresAt: value.expiresAt,
	};
}

/**
 * Adds the absolute access-token expiry and serializable version to a login or
 * refresh response so later app launches can decide whether to restore or refresh.
 */
export function createStoredSession(session: LoginResponse, now = Date.now()): StoredSession {
	return {
		version: SESSION_VERSION,
		accessToken: session.accessToken,
		refreshToken: session.refreshToken,
		employee: session.employee,
		expiresAt: now + session.expiresIn * 1000,
	};
}

async function discardStoredSession(): Promise<void> {
	try {
		await deleteItemAsync(SESSION_STORAGE_KEY, STORE_OPTIONS);
	} catch {
		// A corrupt record is ignored by readers, so cleanup is best-effort.
	}
}

/**
 * Reads and validates the single atomic session blob. Invalid or legacy
 * records are discarded so they cannot wedge startup.
 */
export async function readStoredSession(): Promise<StoredSession | null> {
	if (Platform.OS === 'web') {
		return null;
	}

	let raw: string | null;
	try {
		raw = await getItemAsync(SESSION_STORAGE_KEY, STORE_OPTIONS);
	} catch {
		throw new AuthStorageError('Unable to read your saved session securely on this device.');
	}

	if (raw === null) {
		return null;
	}

	let payload: unknown;
	try {
		payload = JSON.parse(raw);
	} catch {
		await discardStoredSession();
		return null;
	}

	const session = parseStoredSession(payload);
	if (session === null) {
		await discardStoredSession();
		return null;
	}

	return session;
}

/**
 * Writes the whole session as one JSON value. Splitting tokens and employee
 * data across keys could leave a half-session after a failed write.
 */
export async function writeStoredSession(session: StoredSession): Promise<void> {
	if (Platform.OS === 'web') {
		return;
	}

	try {
		await setItemAsync(SESSION_STORAGE_KEY, JSON.stringify(session), STORE_OPTIONS);
	} catch {
		throw new AuthStorageError('Unable to save your session securely on this device.');
	}
}

export async function clearStoredSession(): Promise<void> {
	if (Platform.OS === 'web') {
		return;
	}

	try {
		await deleteItemAsync(SESSION_STORAGE_KEY, STORE_OPTIONS);
	} catch {
		throw new AuthStorageError('Unable to clear your saved session on this device.');
	}
}
