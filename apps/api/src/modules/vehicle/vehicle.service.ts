import type { VehicleStatus } from '@vcm/database/client';
import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import { findLocationById } from '#/modules/location/location.repo.ts';
import {
	createVehicleRecord,
	findAllVehicles,
	findVehicleById,
	findVehicleQrCodeById,
	type VehicleDetailRecord,
	type VehicleListResult,
} from './vehicle.repo.ts';
import type { VehicleAccessScope } from './vehicle.access.ts';

export interface CreateVehicleInput {
	vehicleCode: string;
	chassisNumber: string;
	engineNumber?: string | null;
	registrationNumber?: string | null;
	brand: string;
	model: string;
	variant?: string | null;
	color?: string | null;
	status?: VehicleStatus;
	procurementLocationId: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getPrismaErrorCode(error: unknown): string | undefined {
	if (!isRecord(error)) {
		return undefined;
	}
	return typeof error.code === 'string' ? error.code : undefined;
}

function normalizeRequired(value: string, fieldName: string): string {
	const normalized = value.trim();
	if (normalized.length === 0) {
		throw new HttpError(StatusCode.BAD_REQUEST, `${fieldName} is required`);
	}
	return normalized;
}

function normalizeOptional(value: string | null | undefined): string | null {
	if (value === undefined || value === null) {
		return null;
	}
	const normalized = value.trim();
	return normalized.length === 0 ? null : normalized;
}

function normalizeVehicleCode(vehicleCode: string): string {
	return normalizeRequired(vehicleCode, 'Vehicle code').toUpperCase();
}

export async function listVehicles(
	database: DatabaseService,
	scope: VehicleAccessScope,
): Promise<VehicleListResult> {
	return findAllVehicles(database, scope);
}

export async function getVehicleById(
	database: DatabaseService,
	vehicleId: string,
): Promise<VehicleDetailRecord> {
	const vehicle = await findVehicleById(database, vehicleId);
	if (vehicle === null) {
		throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
	}
	return vehicle;
}

export async function getVehicleQrCodeById(
	database: DatabaseService,
	vehicleId: string,
): Promise<{ qrCode: string }> {
	const vehicle = await findVehicleQrCodeById(database, vehicleId);
	if (vehicle === null) {
		throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
	}
	return vehicle;
}

export async function createVehicle(
	database: DatabaseService,
	registeredById: string,
	input: CreateVehicleInput,
): Promise<VehicleDetailRecord> {
	const vehicleCode = normalizeVehicleCode(input.vehicleCode);
	const chassisNumber = normalizeRequired(input.chassisNumber, 'Chassis number').toUpperCase();
	const brand = normalizeRequired(input.brand, 'Brand');
	const model = normalizeRequired(input.model, 'Model');
	const engineNumber = normalizeOptional(input.engineNumber)?.toUpperCase() ?? null;
	const registrationNumber = normalizeOptional(input.registrationNumber)?.toUpperCase() ?? null;
	const variant = normalizeOptional(input.variant);
	const color = normalizeOptional(input.color);
	const procurementLocationId = normalizeRequired(
		input.procurementLocationId,
		'Procurement location',
	);

	const location = await findLocationById(database, procurementLocationId);
	if (location === null || !location.isActive) {
		throw new HttpError(StatusCode.BAD_REQUEST, 'Procurement location not found or inactive');
	}

	try {
		return await createVehicleRecord(database, {
			vehicleCode,
			chassisNumber,
			engineNumber,
			registrationNumber,
			brand,
			model,
			variant,
			color,
			status: input.status,
			procurementLocationId,
			registeredById,
		});
	} catch (error) {
		const code = getPrismaErrorCode(error);
		if (code === 'P2002') {
			throw new HttpError(
				StatusCode.CONFLICT,
				'Vehicle code, chassis number, engine number, registration number, or QR code already exists',
			);
		}
		if (code === 'P2003') {
			throw new HttpError(
				StatusCode.BAD_REQUEST,
				'Procurement location or employee reference is invalid',
			);
		}
		throw error;
	}
}
