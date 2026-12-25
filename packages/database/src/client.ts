import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

export type { Employee, Location } from '../generated/prisma/client.ts';
// biome-ignore lint/performance/noBarrelFile: package entrypoint re-exports Prisma enums/types for workspace consumers.
export { EmployeeRole, LocationType } from '../generated/prisma/enums.ts';
export type {
	EmployeeCreateManyInput,
	LocationCreateManyInput,
} from '../generated/prisma/models.ts';

export type DatabaseClient = PrismaClient;

export function createDatabaseClient(connectionString: string): DatabaseClient {
	const adapter = new PrismaPg({ connectionString });
	return new PrismaClient({ adapter });
}

export async function disconnectDatabaseClient(client: DatabaseClient): Promise<void> {
	await client.$disconnect();
}
