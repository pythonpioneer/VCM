import { createClient, type RedisClientType } from 'redis';
import { ServiceStatus } from '#/constants/healthStatus.ts';

const CONNECT_TIMEOUT_MS = 2000;
const PING_TIMEOUT_MS = 2000;
const MAX_RECONNECT_ATTEMPTS = 3;

export type RedisClient = RedisClientType;

export interface RedisHealth {
	status: ServiceStatus;
}

export interface RedisService {
	client: RedisClient;
	ensureConnected(): Promise<void>;
	checkHealth(): Promise<RedisHealth>;
	close(): Promise<void>;
}

export interface CreateRedisServiceOptions {
	onError?: (error: Error) => void;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
	let timeout: ReturnType<typeof setTimeout> | undefined;
	const timeoutPromise = new Promise<never>((_, reject) => {
		timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
	});

	return Promise.race([promise, timeoutPromise]).finally(() => {
		if (timeout !== undefined) {
			clearTimeout(timeout);
		}
	});
}

export function createRedisService(url: string, options?: CreateRedisServiceOptions): RedisService {
	const client = createClient({
		url,
		// Commands must fail fast instead of queuing while Redis is unreachable.
		disableOfflineQueue: true,
		socket: {
			connectTimeout: CONNECT_TIMEOUT_MS,
			reconnectStrategy: (retries) => {
				if (retries >= MAX_RECONNECT_ATTEMPTS) {
					return false;
				}
				return Math.min(retries * 100, 500);
			},
		},
	});

	// node-redis emits error events for connection failures; always attach a
	// listener so an outage cannot become an unhandled EventEmitter error.
	client.on('error', (error) => {
		options?.onError?.(error);
	});

	let connectPromise: Promise<void> | null = null;

	async function ensureConnected(): Promise<void> {
		if (client.isReady) {
			return;
		}

		// A reconnect attempt is already in flight; report it as unhealthy rather
		// than opening a second socket.
		if (client.isOpen) {
			throw new Error('Redis client is not ready');
		}

		if (connectPromise === null) {
			connectPromise = client
				.connect()
				.then(() => undefined)
				.finally(() => {
					connectPromise = null;
				});
		}

		await connectPromise;

		if (!client.isReady) {
			throw new Error('Redis client is not ready');
		}
	}

	return {
		client,
		ensureConnected,
		async checkHealth() {
			try {
				await ensureConnected();
				await withTimeout(client.ping(), PING_TIMEOUT_MS, 'Redis ping timed out');
				return { status: ServiceStatus.UP };
			} catch {
				return { status: ServiceStatus.DOWN };
			}
		},
		async close() {
			if (client.isOpen) {
				await client.close();
			}
		},
	};
}
