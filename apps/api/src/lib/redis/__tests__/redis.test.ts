import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ServiceStatus } from '#/constants/healthStatus.ts';

const createClient = vi.fn();

vi.mock('redis', () => ({
	createClient,
}));

const { createRedisService } = await import('../redis.ts');

interface FakeRedisClient {
	isReady: boolean;
	isOpen: boolean;
	on: ReturnType<typeof vi.fn>;
	connect: ReturnType<typeof vi.fn>;
	ping: ReturnType<typeof vi.fn>;
	close: ReturnType<typeof vi.fn>;
}

function createFakeRedisClient(): FakeRedisClient {
	const client: FakeRedisClient = {
		isReady: false,
		isOpen: false,
		on: vi.fn(),
		connect: vi.fn(async () => {
			client.isOpen = true;
			client.isReady = true;
			return client;
		}),
		ping: vi.fn(async () => 'PONG'),
		close: vi.fn(async () => {
			client.isOpen = false;
			client.isReady = false;
		}),
	};
	return client;
}

describe('createRedisService', () => {
	let client: FakeRedisClient;

	beforeEach(() => {
		vi.clearAllMocks();
		client = createFakeRedisClient();
		createClient.mockReturnValue(client);
	});

	it('creates a fail-fast redis client from the connection url', () => {
		const service = createRedisService('redis://localhost:6379');

		expect(createClient).toHaveBeenCalledWith({
			url: 'redis://localhost:6379',
			disableOfflineQueue: true,
			socket: {
				connectTimeout: 2000,
				reconnectStrategy: expect.any(Function),
			},
		});
		expect(service.client).toBe(client);
	});

	it('uses a configured connect timeout', () => {
		createRedisService('redis://localhost:6379', { connectTimeoutMs: 750 });

		expect(createClient).toHaveBeenCalledWith(
			expect.objectContaining({
				socket: expect.objectContaining({
					connectTimeout: 750,
				}),
			}),
		);
	});

	it('limits reconnect attempts before failing', () => {
		createRedisService('redis://localhost:6379');
		const config = createClient.mock.calls[0]?.[0] as {
			socket: { reconnectStrategy: (retries: number) => number | false };
		};
		const strategy = config.socket.reconnectStrategy;

		expect(strategy(0)).toBe(0);
		expect(strategy(1)).toBe(100);
		expect(strategy(2)).toBe(200);
		expect(strategy(3)).toBe(false);
	});

	it('forwards client error events to the provided handler', () => {
		const onError = vi.fn();
		createRedisService('redis://localhost:6379', { onError });
		const errorListener = client.on.mock.calls[0]?.[1] as (error: Error) => void;
		const error = new Error('boom');

		errorListener(error);

		expect(client.on).toHaveBeenCalledWith('error', expect.any(Function));
		expect(onError).toHaveBeenCalledWith(error);
	});

	it('connects and pings to report up', async () => {
		const service = createRedisService('redis://localhost:6379');

		await expect(service.checkHealth()).resolves.toEqual({ status: ServiceStatus.UP });
		expect(client.connect).toHaveBeenCalledTimes(1);
		expect(client.ping).toHaveBeenCalledTimes(1);
	});

	it('ensures a connection for cache operations', async () => {
		const service = createRedisService('redis://localhost:6379');

		await service.ensureConnected();

		expect(client.connect).toHaveBeenCalledTimes(1);
		expect(client.ping).not.toHaveBeenCalled();
	});

	it('propagates ensureConnected failures for callers to handle', async () => {
		client.connect.mockRejectedValueOnce(new Error('connection refused'));
		const service = createRedisService('redis://localhost:6379');

		await expect(service.ensureConnected()).rejects.toThrow('connection refused');
	});

	it('reuses an already ready client without reconnecting', async () => {
		const service = createRedisService('redis://localhost:6379');

		await service.checkHealth();
		await service.checkHealth();

		expect(client.connect).toHaveBeenCalledTimes(1);
		expect(client.ping).toHaveBeenCalledTimes(2);
	});

	it('returns down when connecting fails', async () => {
		client.connect.mockRejectedValueOnce(new Error('connection refused'));
		const service = createRedisService('redis://localhost:6379');

		await expect(service.checkHealth()).resolves.toEqual({ status: ServiceStatus.DOWN });
	});

	it('allows health checks to retry during cooldown', async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
		try {
			client.connect.mockRejectedValueOnce(new Error('connection refused'));
			const service = createRedisService('redis://localhost:6379', {
				unavailableCooldownMs: 5000,
			});

			await expect(service.ensureConnected()).rejects.toThrow('connection refused');
			await expect(service.ensureConnected()).rejects.toThrow(
				'Redis is temporarily unavailable',
			);
			expect(client.connect).toHaveBeenCalledTimes(1);

			await expect(service.checkHealth()).resolves.toEqual({ status: ServiceStatus.UP });
			expect(client.connect).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});

	it('returns down when ping fails', async () => {
		client.ping.mockRejectedValueOnce(new Error('socket closed'));
		const service = createRedisService('redis://localhost:6379');

		await expect(service.checkHealth()).resolves.toEqual({ status: ServiceStatus.DOWN });
	});

	it('returns down while a reconnect is in progress', async () => {
		client.isOpen = true;
		client.isReady = false;
		const service = createRedisService('redis://localhost:6379');

		await expect(service.checkHealth()).resolves.toEqual({ status: ServiceStatus.DOWN });
		expect(client.connect).not.toHaveBeenCalled();
		expect(client.ping).not.toHaveBeenCalled();
	});

	it('returns down when the ping times out', async () => {
		vi.useFakeTimers();
		try {
			client.ping.mockReturnValueOnce(
				new Promise(() => {
					// Simulate a Redis ping that never resolves.
				}),
			);
			const service = createRedisService('redis://localhost:6379');

			const healthPromise = service.checkHealth();
			await vi.advanceTimersByTimeAsync(2000);

			await expect(healthPromise).resolves.toEqual({ status: ServiceStatus.DOWN });
		} finally {
			vi.useRealTimers();
		}
	});

	it('cools down after a connect failure to avoid repeated connect attempts', async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
		try {
			client.connect.mockRejectedValueOnce(new Error('connection refused'));
			const service = createRedisService('redis://localhost:6379', {
				unavailableCooldownMs: 5000,
			});

			await expect(service.ensureConnected()).rejects.toThrow('connection refused');
			await expect(service.ensureConnected()).rejects.toThrow(
				'Redis is temporarily unavailable',
			);

			expect(client.connect).toHaveBeenCalledTimes(1);

			await vi.advanceTimersByTimeAsync(5000);
			await service.ensureConnected();

			expect(client.connect).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});

	it('health checks bypass cooldown and can recover redis', async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
		try {
			client.connect.mockRejectedValueOnce(new Error('connection refused'));
			const service = createRedisService('redis://localhost:6379', {
				unavailableCooldownMs: 5000,
			});

			await expect(service.ensureConnected()).rejects.toThrow('connection refused');
			await expect(service.checkHealth()).resolves.toEqual({ status: ServiceStatus.UP });
			expect(client.connect).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});

	it('returns down when connect times out', async () => {
		vi.useFakeTimers();
		try {
			client.connect.mockReturnValueOnce(
				new Promise(() => {
					// Simulate a connect that never resolves.
				}),
			);
			const service = createRedisService('redis://localhost:6379', {
				connectTimeoutMs: 200,
				unavailableCooldownMs: 0,
			});

			const healthPromise = service.checkHealth();
			await vi.advanceTimersByTimeAsync(200);

			await expect(healthPromise).resolves.toEqual({ status: ServiceStatus.DOWN });
		} finally {
			vi.useRealTimers();
		}
	});

	it('closes an open client', async () => {
		client.isOpen = true;
		client.isReady = true;
		const service = createRedisService('redis://localhost:6379');

		await service.close();

		expect(client.close).toHaveBeenCalledTimes(1);
	});

	it('does not close a client that was never opened', async () => {
		const service = createRedisService('redis://localhost:6379');

		await service.close();

		expect(client.close).not.toHaveBeenCalled();
	});
});
