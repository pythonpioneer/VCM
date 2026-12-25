import { ServiceStatus } from '#/constants/healthStatus.ts';
import type { DatabaseService } from '#/lib/db/database.ts';

export interface EmployeeFindManyQuery {
	select?: Record<string, boolean>;
	orderBy?: { employeeCode?: 'asc' | 'desc' };
}

export type EmployeeFindMany = (query: EmployeeFindManyQuery) => Promise<unknown[]>;

export interface FakeDatabaseOptions {
	status?: ServiceStatus;
	onCheckHealth?: () => Promise<void> | void;
	employeeFindMany?: EmployeeFindMany;
}

export function createFakeDatabaseService(
	options?: FakeDatabaseOptions,
): DatabaseService & { closeCalls: number; checkHealthCalls: number } {
	let closeCalls = 0;
	let checkHealthCalls = 0;
	const status = options?.status ?? ServiceStatus.UP;
	const employee = options?.employeeFindMany ? { findMany: options.employeeFindMany } : undefined;
	// biome-ignore lint/nursery/noUnsafeTypeAssertion: test double only provides the Prisma delegates used by tests.
	const client = { employee } as unknown as DatabaseService['client'];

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
