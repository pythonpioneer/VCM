import { ServiceStatus } from '#/constants/healthStatus.ts';
import type { DatabaseService } from '#/lib/db/database.ts';

export function createFakeDatabaseService(options?: {
	status?: ServiceStatus;
	onCheckHealth?: () => Promise<void> | void;
}): DatabaseService & { closeCalls: number; checkHealthCalls: number } {
	let closeCalls = 0;
	let checkHealthCalls = 0;
	const status = options?.status ?? ServiceStatus.UP;
	// biome-ignore lint/nursery/noUnsafeTypeAssertion: test double only needs the DatabaseService client slot.
	const client = Object.create(null) as unknown as DatabaseService['client'];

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
