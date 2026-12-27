import { ServiceStatus } from '#/constants/healthStatus.ts';
import type { RedisService } from '#/lib/redis/redis.ts';

export interface FakeRedisOptions {
	status?: ServiceStatus;
	onCheckHealth?: () => Promise<void> | void;
}

export function createFakeRedisService(
	options?: FakeRedisOptions,
): RedisService & { closeCalls: number; checkHealthCalls: number } {
	let closeCalls = 0;
	let checkHealthCalls = 0;
	const status = options?.status ?? ServiceStatus.UP;
	const client = {} as unknown as RedisService['client'];

	return {
		client,
		get closeCalls() {
			return closeCalls;
		},
		get checkHealthCalls() {
			return checkHealthCalls;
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
