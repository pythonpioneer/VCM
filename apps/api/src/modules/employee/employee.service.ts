import type { EmployeeRole } from '@vcm/database/client';
import {
	canAssignLocationTypeToRole,
	getEmployeeCodePrefix,
	isEmployeeLocationForbidden,
	isEmployeeLocationRequired,
	isValidEmployeeCodeSuffix,
	normalizeEmployeeCodeSuffix,
} from '@vcm/shared/contracts';
import { StatusCode } from '#/constants/statusCode.ts';
import { hashPassword } from '#/lib/auth/password.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { RedisService } from '#/lib/redis/redis.ts';
import { findLocationById } from '#/modules/location/location.repo.ts';
import {
	type EmployeeCacheLogger,
	invalidateEmployeeListCache,
	readEmployeeListCache,
	readEmployeeMeCache,
	writeEmployeeListCache,
	writeEmployeeMeCache,
} from './employee.cache.ts';
import {
	createEmployeeRecord,
	type EmployeeListResult,
	type EmployeeRecord,
	findAllEmployees,
	findEmployeeById,
} from './employee.repo.ts';

export interface ListEmployeesInput {
	search?: string;
	locationCode?: string;
	locationName?: string;
}

function normalizeFilter(value: string | undefined): string | undefined {
	if (value === undefined) {
		return undefined;
	}

	const trimmed = value.trim();
	return trimmed.length === 0 ? undefined : trimmed;
}

export async function listEmployees(
	database: DatabaseService,
	redis: RedisService,
	logger: EmployeeCacheLogger,
	input: ListEmployeesInput,
): Promise<EmployeeListResult> {
	const filters = {
		search: normalizeFilter(input.search),
		locationCode: normalizeFilter(input.locationCode),
		locationName: normalizeFilter(input.locationName),
	};

	const cached = await readEmployeeListCache(redis, filters, logger);
	if (cached !== null) {
		return cached;
	}

	const result = await findAllEmployees(database, filters);
	await writeEmployeeListCache(redis, filters, result, logger);
	return result;
}

export async function getCurrentEmployee(
	database: DatabaseService,
	redis: RedisService,
	logger: EmployeeCacheLogger,
	employeeId: string,
): Promise<EmployeeRecord> {
	const cached = await readEmployeeMeCache(redis, employeeId, logger);
	if (cached !== null) {
		if (!cached.isActive) {
			throw new HttpError(StatusCode.UNAUTHORIZED, 'Employee account not found or inactive');
		}
		return cached;
	}

	const employee = await findEmployeeById(database, employeeId);
	if (employee === null || !employee.isActive) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Employee account not found or inactive');
	}

	await writeEmployeeMeCache(redis, employee, logger);
	return employee;
}

export interface CreateEmployeeInput {
	employeeCode: string;
	name: string;
	email: string;
	password: string;
	phone?: string | null;
	role: EmployeeRole;
	locationId?: string | null;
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

function normalizeEmployeeCode(employeeCode: string, role: EmployeeRole): string {
	const normalized = employeeCode.trim().toUpperCase();
	const prefix = getEmployeeCodePrefix(role);
	const marker = `${prefix}-`;
	const suffix = normalized.startsWith(marker) ? normalized.slice(marker.length) : '';
	if (!isValidEmployeeCodeSuffix(suffix)) {
		throw new HttpError(
			StatusCode.BAD_REQUEST,
			`Employee code must start with ${prefix}- followed by numbers only`,
		);
	}
	return `${prefix}-${normalizeEmployeeCodeSuffix(suffix)}`;
}

export async function createEmployee(
	database: DatabaseService,
	redis: RedisService,
	logger: EmployeeCacheLogger,
	input: CreateEmployeeInput,
): Promise<EmployeeRecord> {
	const name = input.name.trim();
	const email = input.email.trim().toLowerCase();
	const phone = input.phone?.trim() || null;
	const employeeCode = normalizeEmployeeCode(input.employeeCode, input.role);

	if (name.length === 0 || email.length === 0) {
		throw new HttpError(StatusCode.BAD_REQUEST, 'Employee name and email are required');
	}

	const locationId = typeof input.locationId === 'string' ? input.locationId.trim() : '';
	if (isEmployeeLocationForbidden(input.role)) {
		if (locationId.length > 0) {
			throw new HttpError(
				StatusCode.BAD_REQUEST,
				'Runner employees cannot be assigned a location',
			);
		}
	} else if (locationId.length === 0) {
		if (isEmployeeLocationRequired(input.role)) {
			throw new HttpError(StatusCode.BAD_REQUEST, 'Location is required for this role');
		}
	} else {
		const location = await findLocationById(database, locationId);
		if (location === null || !location.isActive) {
			throw new HttpError(StatusCode.BAD_REQUEST, 'Location not found or inactive');
		}
		if (!canAssignLocationTypeToRole(input.role, location.type)) {
			throw new HttpError(
				StatusCode.BAD_REQUEST,
				'Selected location is not valid for this role',
			);
		}
	}

	const normalizedLocationId = locationId.length > 0 ? locationId : null;
	const passwordHash = await hashPassword(input.password);

	let employee: EmployeeRecord;
	try {
		employee = await createEmployeeRecord(database, {
			employeeCode,
			name,
			email,
			passwordHash,
			phone,
			role: input.role,
			locationId: normalizedLocationId,
		});
	} catch (error) {
		const code = getPrismaErrorCode(error);
		if (code === 'P2002') {
			throw new HttpError(
				StatusCode.CONFLICT,
				'Employee code, email, or phone already exists',
			);
		}
		if (code === 'P2003') {
			throw new HttpError(StatusCode.BAD_REQUEST, 'Location not found or inactive');
		}
		throw error;
	}

	// Drop every cached filter combination after the new row is committed so the
	// next list request repopulates from Postgres.
	await invalidateEmployeeListCache(redis, logger);
	return employee;
}
