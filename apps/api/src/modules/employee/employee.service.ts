import type { EmployeeRole } from '@vcm/database/client';
import { StatusCode } from '#/constants/statusCode.ts';
import { hashPassword } from '#/lib/auth/password.ts';
import type { DatabaseService } from '#/lib/db/database.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import {
	createEmployeeRecord,
	type EmployeeListResult,
	type EmployeeRecord,
	findAllEmployees,
	findEmployeeById,
	findLocationById,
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
	input: ListEmployeesInput,
): Promise<EmployeeListResult> {
	return findAllEmployees(database, {
		search: normalizeFilter(input.search),
		locationCode: normalizeFilter(input.locationCode),
		locationName: normalizeFilter(input.locationName),
	});
}

export async function getCurrentEmployee(
	database: DatabaseService,
	employeeId: string,
): Promise<EmployeeRecord> {
	const employee = await findEmployeeById(database, employeeId);
	if (employee === null || !employee.isActive) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Employee account not found or inactive');
	}
	return employee;
}

export interface CreateEmployeeInput {
	employeeCode: string;
	name: string;
	email: string;
	password: string;
	phone?: string | null;
	role: EmployeeRole;
	locationId: string;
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

export async function createEmployee(
	database: DatabaseService,
	input: CreateEmployeeInput,
): Promise<EmployeeRecord> {
	const employeeCode = input.employeeCode.trim();
	const name = input.name.trim();
	const email = input.email.trim().toLowerCase();
	const phone = input.phone?.trim() || null;

	if (employeeCode.length === 0 || name.length === 0 || email.length === 0) {
		throw new HttpError(StatusCode.BAD_REQUEST, 'Employee code, name, and email are required');
	}

	const location = await findLocationById(database, input.locationId);
	if (location === null || !location.isActive) {
		throw new HttpError(StatusCode.BAD_REQUEST, 'Location not found or inactive');
	}

	const passwordHash = await hashPassword(input.password);

	try {
		return await createEmployeeRecord(database, {
			employeeCode,
			name,
			email,
			passwordHash,
			phone,
			role: input.role,
			locationId: input.locationId,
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
}
