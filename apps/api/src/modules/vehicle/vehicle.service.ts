import type { VehicleStatus } from '@vcm/database/client';
import {
	normalizeRegistrationNumber,
	REGISTRATION_NUMBER_VALIDATION_MESSAGE,
} from '@vcm/shared/contracts';
import { StatusCode } from '#/constants/statusCode.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { RedisService } from '#/lib/redis/redis.ts';
import { findLocationById } from '#/modules/location/location.repo.ts';
import type { VehicleAccessScope } from './vehicle.access.ts';
import {
	invalidateVehicleListCache,
	readVehicleListCache,
	type VehicleCacheLogger,
	writeVehicleListCache,
} from './vehicle.cache.ts';
import {
	createVehicleRecord,
	findAllVehicles,
	findVehicleById,
	findVehicleHistoryById,
	findVehicleHistoryByRegistrationNumber,
	type VehicleDetailRecord,
	type VehicleHistoryResult,
	type VehicleListFilters,
	type VehicleListResult,
} from './vehicle.repo.ts';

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

export interface ListVehiclesInput {
	search?: string;
	locationCode?: string;
	locationName?: string;
	addedBy?: string;
	addedFrom?: string;
	addedTo?: string;
	sortBy?: 'createdAt' | 'vehicleName';
	sortOrder?: 'asc' | 'desc';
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

function normalizeFilter(value: string | undefined): string | undefined {
	if (value === undefined) {
		return undefined;
	}
	const trimmed = value.trim();
	return trimmed.length === 0 ? undefined : trimmed;
}

function parseDateFilter(value: string | undefined, fieldName: string): Date | undefined {
	const normalized = normalizeFilter(value);
	if (normalized === undefined) {
		return undefined;
	}
	const date = new Date(normalized);
	if (Number.isNaN(date.getTime())) {
		throw new HttpError(StatusCode.BAD_REQUEST, `${fieldName} must be a valid date-time`);
	}
	return date;
}

function normalizeListFilters(input: ListVehiclesInput): VehicleListFilters {
	const addedFrom = parseDateFilter(input.addedFrom, 'addedFrom');
	const addedTo = parseDateFilter(input.addedTo, 'addedTo');
	if (addedFrom !== undefined && addedTo !== undefined && addedFrom > addedTo) {
		throw new HttpError(StatusCode.BAD_REQUEST, 'addedFrom must be before or equal to addedTo');
	}

	const sortBy = input.sortBy ?? 'createdAt';
	const sortOrder = input.sortOrder ?? (sortBy === 'vehicleName' ? 'asc' : 'desc');

	return {
		search: normalizeFilter(input.search),
		locationCode: normalizeFilter(input.locationCode),
		locationName: normalizeFilter(input.locationName),
		addedBy: normalizeFilter(input.addedBy),
		addedFrom,
		addedTo,
		sortBy,
		sortOrder,
	};
}

export async function listVehicles(
	database: DatabaseService,
	redis: RedisService,
	logger: VehicleCacheLogger,
	scope: VehicleAccessScope,
	input: ListVehiclesInput,
): Promise<VehicleListResult> {
	const filters = normalizeListFilters(input);
	const cached = await readVehicleListCache(redis, scope, filters, logger);
	if (cached !== null) {
		return cached;
	}

	const result = await findAllVehicles(database, scope, filters);
	await writeVehicleListCache(redis, scope, filters, result, logger);
	return result;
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

export async function getVehicleHistoryById(
	database: DatabaseService,
	vehicleId: string,
): Promise<VehicleHistoryResult> {
	const history = await findVehicleHistoryById(database, vehicleId);
	if (history === null) {
		throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
	}
	return history;
}

export async function getVehicleHistoryByRegistrationNumber(
	database: DatabaseService,
	registrationNumber: string,
): Promise<VehicleHistoryResult> {
	const normalized = normalizeRegistrationNumber(registrationNumber);
	if (normalized === null) {
		throw new HttpError(StatusCode.BAD_REQUEST, REGISTRATION_NUMBER_VALIDATION_MESSAGE);
	}
	const history = await findVehicleHistoryByRegistrationNumber(database, normalized);
	if (history === null) {
		throw new HttpError(StatusCode.NOT_FOUND, 'Vehicle not found');
	}
	return history;
}

export async function createVehicle(
	database: DatabaseService,
	redis: RedisService,
	logger: VehicleCacheLogger,
	registeredById: string,
	input: CreateVehicleInput,
): Promise<VehicleDetailRecord> {
	const vehicleCode = normalizeVehicleCode(input.vehicleCode);
	const chassisNumber = normalizeRequired(input.chassisNumber, 'Chassis number').toUpperCase();
	const brand = normalizeRequired(input.brand, 'Brand');
	const model = normalizeRequired(input.model, 'Model');
	const engineNumber = normalizeOptional(input.engineNumber)?.toUpperCase() ?? null;
	const rawRegistrationNumber = normalizeOptional(input.registrationNumber);
	const registrationNumber =
		rawRegistrationNumber === null ? null : normalizeRegistrationNumber(rawRegistrationNumber);
	if (rawRegistrationNumber !== null && registrationNumber === null) {
		throw new HttpError(StatusCode.BAD_REQUEST, REGISTRATION_NUMBER_VALIDATION_MESSAGE);
	}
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
		const vehicle = await createVehicleRecord(database, {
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
		await invalidateVehicleListCache(redis, logger);
		return vehicle;
	} catch (error) {
		const code = getPrismaErrorCode(error);
		if (code === 'P2002') {
			throw new HttpError(
				StatusCode.CONFLICT,
				'Vehicle code, chassis number, engine number, or registration number already exists',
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
