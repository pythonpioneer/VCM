import { ServiceStatus } from '#/constants/healthStatus.ts';
import type { RedisService } from '#/lib/redis/redis.ts';

export interface FakeRedisOptions {
	status?: ServiceStatus;
	onCheckHealth?: () => Promise<void> | void;
	ensureConnectedError?: Error;
	getError?: Error;
	setError?: Error;
	delError?: Error;
	scanError?: Error;
}

export interface FakeRedisSetCall {
	key: string;
	value: string;
	options: unknown;
}

export interface FakeRedisService extends RedisService {
	readonly closeCalls: number;
	readonly checkHealthCalls: number;
	readonly ensureConnectedCalls: number;
	readonly store: Map<string, string>;
	readonly getCalls: string[];
	readonly setCalls: FakeRedisSetCall[];
	readonly delCalls: Array<string | string[]>;
	readonly deletedKeys: string[];
}

interface FakeScanOptions {
	MATCH?: string;
	COUNT?: number;
}

function globToRegExp(pattern: string): RegExp {
	const escaped = pattern
		.split('*')
		.map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
		.join('.*');
	return new RegExp(`^${escaped}$`);
}

export function createFakeRedisService(options?: FakeRedisOptions): FakeRedisService {
	let closeCalls = 0;
	let checkHealthCalls = 0;
	let ensureConnectedCalls = 0;
	const status = options?.status ?? ServiceStatus.UP;
	const store = new Map<string, string>();
	const getCalls: string[] = [];
	const setCalls: FakeRedisSetCall[] = [];
	const delCalls: Array<string | string[]> = [];
	const deletedKeys: string[] = [];

	const client = {
		async get(key: string): Promise<string | null> {
			getCalls.push(key);
			if (options?.getError !== undefined) {
				throw options.getError;
			}
			return store.get(key) ?? null;
		},
		async set(key: string, value: string, setOptions?: unknown): Promise<'OK'> {
			setCalls.push({ key, value, options: setOptions });
			if (options?.setError !== undefined) {
				throw options.setError;
			}
			store.set(key, value);
			return 'OK';
		},
		async del(keys: string | string[]): Promise<number> {
			delCalls.push(keys);
			const keyList = Array.isArray(keys) ? keys : [keys];
			if (options?.delError !== undefined) {
				throw options.delError;
			}
			let deleted = 0;
			for (const key of keyList) {
				deletedKeys.push(key);
				if (store.delete(key)) {
					deleted += 1;
				}
			}
			return deleted;
		},
		async *scanIterator(scanOptions?: FakeScanOptions): AsyncGenerator<string[]> {
			if (options?.scanError !== undefined) {
				throw options.scanError;
			}
			const matcher = globToRegExp(scanOptions?.MATCH ?? '*');
			const keys = [...store.keys()].filter((key) => matcher.test(key));
			const batchSize = Math.max(1, scanOptions?.COUNT ?? 100);
			for (let index = 0; index < keys.length; index += batchSize) {
				yield keys.slice(index, index + batchSize);
			}
		},
	} as unknown as RedisService['client'];

	return {
		client,
		store,
		getCalls,
		setCalls,
		delCalls,
		deletedKeys,
		get closeCalls() {
			return closeCalls;
		},
		get checkHealthCalls() {
			return checkHealthCalls;
		},
		get ensureConnectedCalls() {
			return ensureConnectedCalls;
		},
		async ensureConnected() {
			ensureConnectedCalls += 1;
			if (options?.ensureConnectedError !== undefined) {
				throw options.ensureConnectedError;
			}
		},
		async checkHealth() {
			checkHealthCalls += 1;
			await options?.onCheckHealth?.();
			return { status };
		},
		async close() {
			closeCalls += 1;
		},
	};
}
