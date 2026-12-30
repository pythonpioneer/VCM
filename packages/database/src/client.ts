import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

export type { Employee, Location } from '../generated/prisma/client.ts';
export { Prisma } from '../generated/prisma/client.ts';
export {
	CustodyType,
	EmployeeRole,
	HandoverMedium,
	HandoverStatus,
	LocationType,
	VehicleStatus,
} from '../generated/prisma/enums.ts';
export type {
	EmployeeCreateManyInput,
	LocationCreateManyInput,
	VehicleCreateManyInput,
	VehicleHandoverCreateManyInput,
	VehicleMovementCreateManyInput,
	VehicleStatusHistoryCreateManyInput,
} from '../generated/prisma/models.ts';

export type DatabaseClient = PrismaClient;

export function createDatabaseClient(connectionString: string): DatabaseClient {
	const adapter = new PrismaPg({
		connectionString,
		min: 1,
		max: 5,
		connectionTimeoutMillis: 5_000, // 5 sec
		idleTimeoutMillis: 30_000, // 30 sec
		maxLifetimeSeconds: 1_800, // 30 min
		statement_timeout: 10_000, // 10 sec
		keepAlive: true,
	});
	return new PrismaClient({ adapter });
}

export async function disconnectDatabaseClient(client: DatabaseClient): Promise<void> {
	await client.$disconnect();
}
