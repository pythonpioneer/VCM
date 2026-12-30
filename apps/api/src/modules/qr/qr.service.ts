import {
	normalizeRegistrationNumber,
	REGISTRATION_NUMBER_VALIDATION_MESSAGE,
} from '@vcm/shared/contracts';
import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import {
	findEmployeeQrById,
	findLocationQrById,
	findVehicleQrByRegistrationNumber,
} from './qr.repo.ts';

async function findQrCode(
	database: DatabaseService,
	entityId: string,
	notFoundMessage: string,
	findById: (database: DatabaseService, entityId: string) => Promise<{ id: string } | null>,
): Promise<{ qrCode: string }> {
	const entity = await findById(database, entityId);
	if (entity === null) {
		throw new HttpError(StatusCode.NOT_FOUND, notFoundMessage);
	}
	return { qrCode: entity.id };
}

export async function getVehicleQrCode(
	database: DatabaseService,
	registrationNumber: string,
): Promise<{ qrCode: string }> {
	const normalized = normalizeRegistrationNumber(registrationNumber);
	if (normalized === null) {
		throw new HttpError(StatusCode.BAD_REQUEST, REGISTRATION_NUMBER_VALIDATION_MESSAGE);
	}
	const vehicle = await findVehicleQrByRegistrationNumber(database, normalized);
	if (vehicle === null) {
		throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
	}
	return { qrCode: vehicle.id };
}

export async function getEmployeeQrCode(
	database: DatabaseService,
	employeeId: string,
): Promise<{ qrCode: string }> {
	return findQrCode(database, employeeId, 'Employee not found', findEmployeeQrById);
}

export async function getLocationQrCode(
	database: DatabaseService,
	locationId: string,
): Promise<{ qrCode: string }> {
	return findQrCode(database, locationId, 'Location not found', findLocationQrById);
}
