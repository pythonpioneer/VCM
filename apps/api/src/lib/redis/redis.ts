import { createClient, type RedisClientType } from 'redis';
import { ServiceStatus } from '#/constants/healthStatus.ts';

const DEFAULT_CONNECT_TIMEOUT_MS = 2000;
const DEFAULT_PING_TIMEOUT_MS = 2000;
const DEFAULT_UNAVAILABLE_COOLDOWN_MS = 5000;
const MAX_RECONNECT_ATTEMPTS = 3;

export type RedisClient = RedisClientType;

export interface RedisHealth {
	status: ServiceStatus;
}

export interface RedisService {
	client: RedisClient;
	ensureConnected(options?: { bypassCooldown?: boolean; block?: boolean }): Promise<void>;
	checkHealth(): Promise<RedisHealth>;
	close(): Promise<void>;
}

export interface CreateRedisServiceOptions {
	onError?: (error: Error) => void;
	connectTimeoutMs?: number;
	pingTimeoutMs?: number;
	unavailableCooldownMs?: number;
}

async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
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
	const connectTimeoutMs = options?.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;
	const pingTimeoutMs = options?.pingTimeoutMs ?? DEFAULT_PING_TIMEOUT_MS;
	const unavailableCooldownMs = options?.unavailableCooldownMs ?? DEFAULT_UNAVAILABLE_COOLDOWN_MS;
	let unavailableUntil = 0;

	const client = createClient({
		url,
		// Commands must fail fast instead of queuing while Redis is unreachable.
		disableOfflineQueue: true,
		socket: {
			connectTimeout: connectTimeoutMs,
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

	// Avoid repeated connect attempts during an outage
	// cache errors as non-fatal and fall back to the database.
	function markUnavailable(): void {
		if (unavailableCooldownMs > 0) {
			unavailableUntil = Date.now() + unavailableCooldownMs;
		}
	}

	async function ensureConnected(connectOptions?: {
		bypassCooldown?: boolean;
		block?: boolean;
	}): Promise<void> {
		if (client.isReady) {
			unavailableUntil = 0;
			return;
		}

		const now = Date.now();
		if (!connectOptions?.bypassCooldown && unavailableUntil > now) {
			throw new Error('Redis is temporarily unavailable');
		}

		// A reconnect attempt is already in flight; fail fast without extending the
		// cooldown so a future health check/request can retry after it settles.
		if (client.isOpen) {
			throw new Error('Redis client is not ready');
		}

		if (connectPromise === null) {
			connectPromise = withTimeout(
				client.connect().then(() => undefined),
				connectTimeoutMs,
				'Redis connect timed out',
			)
				.then(() => {
					if (client.isReady) {
						unavailableUntil = 0;
						return;
					}
					markUnavailable();
					throw new Error('Redis client is not ready');
				})
				.catch((error) => {
					markUnavailable();
					throw error;
				})
				.finally(() => {
					connectPromise = null;
				});
		}

		if (connectOptions?.block === false) {
			// Avoid blocking request latency on Redis outages; background connect
			// updates cooldown state and cache callers fall back to DB.
			void connectPromise.catch(() => undefined);
			throw new Error('Redis connection in progress');
		}

		await connectPromise;
	}

	return {
		client,
		ensureConnected,
		async checkHealth() {
			try {
				await ensureConnected({ bypassCooldown: true });
				await withTimeout(client.ping(), pingTimeoutMs, 'Redis ping timed out');
				unavailableUntil = 0;
				return { status: ServiceStatus.UP };
			} catch {
				markUnavailable();
				return { status: ServiceStatus.DOWN };
			}
		},
		async close() {
			unavailableUntil = 0;
			if (client.isOpen) {
				await client.close();
			}
		},
	};
}
