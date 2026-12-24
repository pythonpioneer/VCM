import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

export type DatabaseClient = PrismaClient;

export function createDatabaseClient(connectionString: string): DatabaseClient {
	const adapter = new PrismaPg({ connectionString });
	return new PrismaClient({ adapter });
}

export async function disconnectDatabaseClient(client: DatabaseClient): Promise<void> {
	await client.$disconnect();
}
