import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoginResponse } from '../types';

const mocks = vi.hoisted(() => ({
	readStoredSession: vi.fn(),
	writeStoredSession: vi.fn(),
	clearStoredSession: vi.fn(),
	createStoredSession: vi.fn(),
	refreshAuthSession: vi.fn(),
	logoutAuthSession: vi.fn(),
	isLoginResponse: vi.fn(),
}));

vi.mock('@/config/env', () => ({ env: { apiBaseUrl: 'http://api.test' } }));

vi.mock('@/features/auth/services/auth-storage', () => {
	class AuthStorageError extends Error {
		constructor(message: string) {
			super(message);
			this.name = 'AuthStorageError';
		}
	}

	return {
		AuthStorageError,
		readStoredSession: mocks.readStoredSession,
		writeStoredSession: mocks.writeStoredSession,
		clearStoredSession: mocks.clearStoredSession,
		createStoredSession: mocks.createStoredSession,
	};
});

vi.mock('@/features/auth/services/auth.service', () => ({
	isLoginResponse: mocks.isLoginResponse,
	refreshAuthSession: mocks.refreshAuthSession,
	logoutAuthSession: mocks.logoutAuthSession,
	login: vi.fn(),
}));

const employee = {
	id: '11111111-1111-4111-8111-111111111111',
	employeeCode: 'ADM-001',
	name: 'Asha Admin',
	email: 'admin@vcm.test',
	phone: null,
	role: 'ADMIN' as const,
	locationId: null,
};

const loginResponse: LoginResponse = {
	accessToken: 'access-old',
	refreshToken: 'refresh-old',
	tokenType: 'Bearer',
	expiresIn: 900,
	employee,
};

function makeStored(
	overrides: Partial<{ accessToken: string; refreshToken: string; expiresAt: number }> = {},
) {
	return {
		version: 1 as const,
		accessToken: loginResponse.accessToken,
		refreshToken: loginResponse.refreshToken,
		employee,
		expiresAt: Date.now() + 60_000,
		...overrides,
	};
}

async function loadModules() {
	vi.resetModules();
	const api = await import('@/lib/api-client');
	const query = await import('@/lib/query-client');
	const session = await import('../auth-session');
	return { api, query, session };
}

beforeEach(() => {
	vi.resetAllMocks();
	vi.unstubAllGlobals();
	mocks.readStoredSession.mockResolvedValue(null);
	mocks.writeStoredSession.mockResolvedValue(undefined);
	mocks.clearStoredSession.mockResolvedValue(undefined);
	mocks.isLoginResponse.mockReturnValue(true);
	mocks.createStoredSession.mockImplementation((session: LoginResponse, now = Date.now()) => ({
		version: 1 as const,
		accessToken: session.accessToken,
		refreshToken: session.refreshToken,
		employee: session.employee,
		expiresAt: now + session.expiresIn * 1000,
	}));
});

describe('mobile auth session', () => {
	it('persists a login and clears cached server state before exposing the session', async () => {
		const { query, session } = await loadModules();
		query.queryClient.setQueryData(['probe'], { ok: true });
		const clearSpy = vi.spyOn(query.queryClient, 'clear');

		await session.establishMobileSession(loginResponse);

		expect(mocks.writeStoredSession).toHaveBeenCalledWith(
			expect.objectContaining({ accessToken: 'access-old', refreshToken: 'refresh-old' }),
		);
		expect(session.getAuthSessionSnapshot()).toMatchObject({
			status: 'authenticated',
			employee,
			notice: undefined,
		});
		expect(clearSpy).toHaveBeenCalled();
		expect(query.queryClient.getQueryData(['probe'])).toBeUndefined();
	});

	it('does not expose an authenticated state when secure storage fails', async () => {
		const { query, session } = await loadModules();
		query.queryClient.setQueryData(['probe'], { ok: true });
		const clearSpy = vi.spyOn(query.queryClient, 'clear');
		mocks.writeStoredSession.mockRejectedValue(new Error('keychain unavailable'));

		await expect(session.establishMobileSession(loginResponse)).rejects.toThrow(
			'keychain unavailable',
		);

		expect(session.getAuthSessionSnapshot().status).toBe('loading');
		expect(clearSpy).not.toHaveBeenCalled();
		expect(query.queryClient.getQueryData(['probe'])).toEqual({ ok: true });
	});

	it('restores an unexpired stored session without refreshing', async () => {
		mocks.readStoredSession.mockResolvedValue(makeStored());
		const { session } = await loadModules();

		await session.bootstrapMobileSession();

		expect(session.getAuthSessionSnapshot()).toMatchObject({
			status: 'authenticated',
			employee,
		});
		expect(mocks.refreshAuthSession).not.toHaveBeenCalled();
	});

	it('refreshes an expired stored access token during bootstrap', async () => {
		mocks.readStoredSession.mockResolvedValue(makeStored({ expiresAt: Date.now() - 1 }));
		mocks.refreshAuthSession.mockResolvedValue({
			...loginResponse,
			accessToken: 'access-new',
			refreshToken: 'refresh-new',
		});
		const { session } = await loadModules();

		await session.bootstrapMobileSession();

		expect(mocks.refreshAuthSession).toHaveBeenCalledWith('refresh-old');
		expect(mocks.writeStoredSession).toHaveBeenCalledWith(
			expect.objectContaining({ accessToken: 'access-new', refreshToken: 'refresh-new' }),
		);
		expect(session.getAuthSessionSnapshot()).toMatchObject({
			status: 'authenticated',
			employee,
		});
	});

	it('expires the session when refresh is rejected during bootstrap', async () => {
		const { api, session } = await loadModules();
		mocks.readStoredSession.mockResolvedValue(makeStored({ expiresAt: Date.now() - 1 }));
		mocks.refreshAuthSession.mockRejectedValue(
			new api.ApiError('http', 'Invalid refresh token', 401),
		);

		await session.bootstrapMobileSession();

		expect(session.getAuthSessionSnapshot()).toMatchObject({
			status: 'anonymous',
			employee: null,
			notice: 'session-expired',
		});
		expect(mocks.clearStoredSession).toHaveBeenCalled();
	});

	it('reports a retryable error when secure storage cannot be read', async () => {
		mocks.readStoredSession.mockRejectedValue(new Error('keychain locked'));
		const { session } = await loadModules();

		await session.bootstrapMobileSession();

		expect(session.getAuthSessionSnapshot().status).toBe('error');
		expect(session.getAuthSessionSnapshot().error).toBeTruthy();
	});

	it('shares one refresh across concurrent 401 retries and uses the rotated token', async () => {
		const fetchMock = vi.fn(async (_input: string, init: { headers?: HeadersInit } = {}) => {
			const authorization = new Headers(init.headers).get('Authorization');
			if (authorization === 'Bearer access-new') {
				return new Response(JSON.stringify({ ok: true }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				});
			}
			return new Response(JSON.stringify({ message: 'Unauthorized' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json' },
			});
		});
		vi.stubGlobal('fetch', fetchMock);
		const { api, session } = await loadModules();
		await session.establishMobileSession(loginResponse);
		mocks.refreshAuthSession.mockResolvedValue({
			...loginResponse,
			accessToken: 'access-new',
			refreshToken: 'refresh-new',
		});

		const results = await Promise.all([
			api.apiRequest('/employees'),
			api.apiRequest('/locations'),
		]);

		expect(results).toEqual([{ ok: true }, { ok: true }]);
		expect(mocks.refreshAuthSession).toHaveBeenCalledTimes(1);
		expect(mocks.refreshAuthSession).toHaveBeenCalledWith('refresh-old');
		expect(session.getAuthSessionSnapshot().status).toBe('authenticated');
		const authorizationHeaders = fetchMock.mock.calls.map(([, init]) =>
			new Headers(init?.headers).get('Authorization'),
		);
		expect(authorizationHeaders.filter((value) => value === 'Bearer access-new')).toHaveLength(
			2,
		);
	});

	it('keeps the local session when server logout fails and clears it on retry', async () => {
		const { api, session } = await loadModules();
		await session.establishMobileSession(loginResponse);
		mocks.logoutAuthSession.mockRejectedValueOnce(new api.ApiError('network', 'offline'));

		await expect(session.logoutMobileSession()).rejects.toBeInstanceOf(api.ApiError);
		expect(session.getAuthSessionSnapshot().status).toBe('authenticated');
		expect(mocks.clearStoredSession).not.toHaveBeenCalled();

		mocks.logoutAuthSession.mockResolvedValueOnce(undefined);
		await session.logoutMobileSession();
		expect(mocks.logoutAuthSession).toHaveBeenLastCalledWith('refresh-old');
		expect(mocks.clearStoredSession).toHaveBeenCalledTimes(1);
		expect(session.getAuthSessionSnapshot()).toMatchObject({
			status: 'anonymous',
			employee: null,
		});
	});
});
