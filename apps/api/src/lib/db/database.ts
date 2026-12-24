import type { DatabaseClient } from '@vcm/database/client';
import { createDatabaseClient, disconnectDatabaseClient } from '@vcm/database/client';
import { pingDatabase } from '@vcm/database/operations/health';
import { ServiceStatus } from '#/constants/healthStatus.ts';

export interface DatabaseHealth {
	status: ServiceStatus;
}

export interface DatabaseService {
	client: DatabaseClient;
	checkHealth(): Promise<DatabaseHealth>;
	close(): Promise<void>;
}

export function createDatabaseService(connectionString: string): DatabaseService {
	const client = createDatabaseClient(connectionString);

	return {
		client,
		async checkHealth() {
			try {
				await pingDatabase(client);
				return { status: ServiceStatus.UP };
			} catch {
				return { status: ServiceStatus.DOWN };
			}
		},
		async close() {
			await disconnectDatabaseClient(client);
		},
	};
}
