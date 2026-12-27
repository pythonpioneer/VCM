import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiRequest, configureApiAuthHandlers } from '../api-client';

afterEach(() => {
	configureApiAuthHandlers(undefined);
	vi.unstubAllGlobals();
});

describe('web apiRequest', () => {
	it('sends cookies and retries once after refreshing an expired session', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ message: 'Unauthorized' }), {
					status: 401,
					headers: { 'Content-Type': 'application/json' },
				}),
			)
			.mockResolvedValueOnce(
				new Response(JSON.stringify({ employees: [], total: 0 }), {
					status: 200,
					headers: { 'Content-Type': 'application/json' },
				}),
			);
		vi.stubGlobal('fetch', fetchMock);
		const refresh = vi.fn().mockResolvedValue(true);
		const onSessionExpired = vi.fn();
		configureApiAuthHandlers({ refresh, onSessionExpired });

		const result = await apiRequest('/employees');

		expect(result).toEqual({ employees: [], total: 0 });
		expect(refresh).toHaveBeenCalledTimes(1);
		expect(onSessionExpired).not.toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledTimes(2);
		for (const [, init] of fetchMock.mock.calls as Array<[string, RequestInit]>) {
			expect(init.credentials).toBe('include');
			expect(new Headers(init.headers).get('Accept')).toBe('application/json');
		}
	});

	it('expires the session and surfaces the API error when refresh fails', async () => {
		const fetchMock = vi.fn().mockResolvedValue(
			new Response(JSON.stringify({ message: 'Session expired' }), {
				status: 401,
				headers: { 'Content-Type': 'application/json' },
			}),
		);
		vi.stubGlobal('fetch', fetchMock);
		const refresh = vi.fn().mockResolvedValue(false);
		const onSessionExpired = vi.fn();
		configureApiAuthHandlers({ refresh, onSessionExpired });

		const error = await apiRequest('/employees').catch((caught: unknown) => caught);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ kind: 'http', status: 401, message: 'Session expired' });
		expect(onSessionExpired).toHaveBeenCalledTimes(1);
	});

	it('does not refresh auth endpoints or calls that opt out', async () => {
		const fetchMock = vi.fn().mockImplementation(
			async () =>
				new Response(JSON.stringify({ message: 'Invalid credentials' }), {
					status: 401,
					headers: { 'Content-Type': 'application/json' },
				}),
		);
		vi.stubGlobal('fetch', fetchMock);
		const refresh = vi.fn().mockResolvedValue(true);
		const onSessionExpired = vi.fn();
		configureApiAuthHandlers({ refresh, onSessionExpired });

		await expect(apiRequest('/auth/refresh')).rejects.toMatchObject({ status: 401 });
		await expect(apiRequest('/employees', { skipAuthRefresh: true })).rejects.toMatchObject({
			status: 401,
		});
		expect(refresh).not.toHaveBeenCalled();
		expect(onSessionExpired).not.toHaveBeenCalled();
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('wraps network failures without leaking the original error', async () => {
		vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

		const error = await apiRequest('/employees').catch((caught: unknown) => caught);

		expect(error).toBeInstanceOf(ApiError);
		expect(error).toMatchObject({ kind: 'network', message: 'The network request failed.' });
	});
});
