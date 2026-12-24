import type { DatabaseClient } from '../client.ts';

export async function pingDatabase(client: DatabaseClient): Promise<void> {
	await client.$queryRaw`SELECT 1`;
}
