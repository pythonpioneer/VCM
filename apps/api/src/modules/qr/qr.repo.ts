import type { DatabaseService } from '#/lib/db/database.ts';

export async function findVehicleQrByRegistrationNumber(
	database: DatabaseService,
	registrationNumber: string,
): Promise<{ id: string } | null> {
	return database.client.vehicle.findFirst({
		where: { registrationNumber: { equals: registrationNumber, mode: 'insensitive' } },
		select: { id: true },
	});
}

export async function findEmployeeQrById(
	database: DatabaseService,
	entityId: string,
): Promise<{ id: string } | null> {
	return database.client.employee.findUnique({
		where: { id: entityId },
		select: { id: true },
	});
}

export async function findLocationQrById(
	database: DatabaseService,
	entityId: string,
): Promise<{ id: string } | null> {
	return database.client.location.findUnique({
		where: { id: entityId },
		select: { id: true },
	});
}
