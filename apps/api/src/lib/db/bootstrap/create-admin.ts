import { Value } from '@sinclair/typebox/value';
import { type DatabaseClient, EmployeeRole, Prisma } from '@vcm/database/client';
import {
	canAssignLocationTypeToRole,
	getAllowedLocationTypesForRole,
	isEmployeeCodeAllowedForRole,
	LOCATION_TYPES,
	type LocationType,
} from '@vcm/shared/contracts';
import { fields, isValidEmailAddress } from '@vcm/shared/validationSchema/fields';
import { hashPassword } from '#/lib/auth/password.ts';

export const DEFAULT_ADMIN_EMPLOYEE_CODE = 'ADM-001';

// The CLI maps a non-zero exit code from this error; message and details are
// operator-facing and must never include the password or its hash.
export class CreateAdminError extends Error {
	readonly details: string[];

	constructor(message: string, details: string[] = []) {
		super(message);
		this.name = 'CreateAdminError';
		this.details = details;
	}
}

export interface CreateAdminInput {
	employeeCode?: string;
	name?: string;
	email?: string;
	phone?: string | null;
	password: string;
	locationCode?: string;
	locationName?: string | null;
	locationType?: string | null;
	dryRun?: boolean;
}

interface ValidatedAdminInput {
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	password: string;
	locationCode: string;
	locationName: string | null;
	locationType: LocationType | null;
	dryRun: boolean;
}

export interface CreateAdminResult {
	action: 'created' | 'dry-run';
	employee: {
		id: string | null;
		employeeCode: string;
		name: string;
		email: string;
		phone: string | null;
		role: 'ADMIN';
		isActive: boolean;
		locationId: string | null;
	};
	location: {
		id: string | null;
		code: string;
		name: string;
		type: LocationType;
		created: boolean;
	};
}

function normalizeOptionalText(value: string | null | undefined): string | null {
	if (typeof value !== 'string') {
		return null;
	}
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : null;
}

function isLocationType(value: string): value is LocationType {
	return LOCATION_TYPES.some((type) => type === value);
}

function parseInput(raw: CreateAdminInput): ValidatedAdminInput {
	const details: string[] = [];

	const employeeCode = (raw.employeeCode ?? DEFAULT_ADMIN_EMPLOYEE_CODE).trim().toUpperCase();
	if (
		!Value.Check(fields.employeeCode, employeeCode) ||
		!isEmployeeCodeAllowedForRole(employeeCode, EmployeeRole.ADMIN)
	) {
		details.push(
			'Employee code (--code / ADMIN_EMPLOYEE_CODE): must look like ADM-001 (ADM- prefix, numbers only, max 50 characters)',
		);
	}

	const name = (raw.name ?? '').trim();
	if (!Value.Check(fields.employeeName, name)) {
		details.push('Name (--name / ADMIN_NAME): must be between 2 and 100 characters');
	}

	const email = (raw.email ?? '').trim().toLowerCase();
	if (!isValidEmailAddress(email)) {
		details.push('Email (--email / ADMIN_EMAIL): must be a valid email address');
	}

	const phone = normalizeOptionalText(raw.phone);
	if (phone !== null && !Value.Check(fields.phone, phone)) {
		details.push('Phone (--phone / ADMIN_PHONE): must be a string');
	}

	if (!Value.Check(fields.password, raw.password)) {
		details.push('Password: must be between 8 and 128 characters');
	}

	const locationCode = (raw.locationCode ?? '').trim();
	if (!Value.Check(fields.locationCode, locationCode)) {
		details.push(
			'Location code (--location-code / ADMIN_LOCATION_CODE): required (for example WH-GGN)',
		);
	}

	const locationName = normalizeOptionalText(raw.locationName);
	if (locationName !== null && !Value.Check(fields.locationName, locationName)) {
		details.push(
			'Location name (--location-name / ADMIN_LOCATION_NAME): must be between 1 and 200 characters',
		);
	}

	const rawLocationType = normalizeOptionalText(raw.locationType);
	let locationType: LocationType | null = null;
	if (rawLocationType !== null) {
		const normalizedType = rawLocationType.toUpperCase();
		if (!isLocationType(normalizedType)) {
			details.push(
				`Location type (--location-type / ADMIN_LOCATION_TYPE): must be one of ${LOCATION_TYPES.join(', ')}`,
			);
		} else if (!canAssignLocationTypeToRole(EmployeeRole.ADMIN, normalizedType)) {
			const allowed = getAllowedLocationTypesForRole(EmployeeRole.ADMIN).join(', ');
			details.push(
				`Location type (--location-type / ADMIN_LOCATION_TYPE): ADMIN locations must be one of ${allowed}`,
			);
		} else {
			locationType = normalizedType;
		}
	}

	if (details.length > 0) {
		throw new CreateAdminError('Invalid admin bootstrap configuration', details);
	}

	return {
		employeeCode,
		name,
		email,
		phone,
		password: raw.password,
		locationCode,
		locationName,
		locationType,
		dryRun: raw.dryRun === true,
	};
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function describeConflictTarget(meta: unknown): string {
	if (!isRecord(meta)) {
		return 'a unique field';
	}
	const target = meta.target;
	if (Array.isArray(target) && target.every((entry) => typeof entry === 'string')) {
		return target.join(', ');
	}
	if (typeof target === 'string' && target.length > 0) {
		return target;
	}
	return 'employee code, email, phone, or location code';
}

// Map Prisma write errors that are expected during bootstrap into actionable
// operator errors instead of leaking raw engine messages.
function mapWriteError(error: unknown): CreateAdminError | null {
	if (!isRecord(error)) {
		return null;
	}

	if (error.code === 'P2002') {
		return new CreateAdminError(
			`Cannot create admin: a record with the same ${describeConflictTarget(error.meta)} already exists`,
		);
	}

	if (error.code === 'P2034') {
		return new CreateAdminError(
			'Concurrent write conflict while creating the admin; re-run the command',
		);
	}

	return null;
}

function adminAlreadyExistsError(admin: { employeeCode: string; email: string }): CreateAdminError {
	return new CreateAdminError(
		`An ADMIN already exists (${admin.employeeCode} / ${admin.email}); refusing to create another`,
		['Use the existing admin account, or create non-admin employees through POST /employees'],
	);
}

export async function createAdmin(
	client: DatabaseClient,
	rawInput: CreateAdminInput,
): Promise<CreateAdminResult> {
	const input = parseInput(rawInput);

	const existingAdmin = await client.employee.findFirst({
		where: { role: EmployeeRole.ADMIN },
		select: { employeeCode: true, email: true },
	});
	if (existingAdmin !== null) {
		throw adminAlreadyExistsError(existingAdmin);
	}

	const existingLocation = await client.location.findUnique({
		where: { code: input.locationCode },
		select: { id: true, code: true, name: true, type: true, isActive: true },
	});

	let location: CreateAdminResult['location'];
	if (existingLocation !== null) {
		if (!existingLocation.isActive) {
			throw new CreateAdminError(
				`Location ${existingLocation.code} is inactive and cannot be assigned to the admin`,
			);
		}
		if (!canAssignLocationTypeToRole(EmployeeRole.ADMIN, existingLocation.type)) {
			const allowed = getAllowedLocationTypesForRole(EmployeeRole.ADMIN).join(', ');
			throw new CreateAdminError(
				`Location ${existingLocation.code} has type ${existingLocation.type}; ADMIN locations must be one of ${allowed}`,
			);
		}
		location = {
			id: existingLocation.id,
			code: existingLocation.code,
			name: existingLocation.name,
			type: existingLocation.type,
			created: false,
		};
	} else {
		const missing: string[] = [];
		if (input.locationName === null) {
			missing.push(
				'Location name (--location-name / ADMIN_LOCATION_NAME): required because the location does not exist yet',
			);
		}
		if (input.locationType === null) {
			missing.push(
				`Location type (--location-type / ADMIN_LOCATION_TYPE): required because the location does not exist yet (one of ${getAllowedLocationTypesForRole(EmployeeRole.ADMIN).join(', ')})`,
			);
		}
		if (input.locationName === null || input.locationType === null) {
			throw new CreateAdminError(
				`Location "${input.locationCode}" does not exist and cannot be created`,
				missing,
			);
		}
		location = {
			id: null,
			code: input.locationCode,
			name: input.locationName,
			type: input.locationType,
			created: true,
		};
	}

	if (input.dryRun) {
		return {
			action: 'dry-run',
			employee: {
				id: null,
				employeeCode: input.employeeCode,
				name: input.name,
				email: input.email,
				phone: input.phone,
				role: 'ADMIN',
				isActive: true,
				locationId: location.id,
			},
			location,
		};
	}

	// Hash before opening the transaction so CPU-bound Argon2 work never holds
	// database locks or a serializable transaction open.
	const passwordHash = await hashPassword(input.password);

	try {
		const created = await client.$transaction(
			async (tx) => {
				// Re-check inside the serializable transaction so two concurrent
				// bootstrap runs cannot both create an ADMIN.
				const concurrentAdmin = await tx.employee.findFirst({
					where: { role: EmployeeRole.ADMIN },
					select: { employeeCode: true, email: true },
				});
				if (concurrentAdmin !== null) {
					throw adminAlreadyExistsError(concurrentAdmin);
				}

				let locationId = location.id;
				if (locationId === null) {
					const createdLocation = await tx.location.create({
						data: { code: location.code, name: location.name, type: location.type },
						select: { id: true },
					});
					locationId = createdLocation.id;
				}

				const employee = await tx.employee.create({
					data: {
						employeeCode: input.employeeCode,
						name: input.name,
						email: input.email,
						passwordHash,
						phone: input.phone,
						role: EmployeeRole.ADMIN,
						locationId,
						isActive: true,
					},
					select: {
						id: true,
						employeeCode: true,
						name: true,
						email: true,
						phone: true,
						role: true,
						locationId: true,
						isActive: true,
					},
				});

				return { employee, locationId };
			},
			{ isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
		);

		return {
			action: 'created',
			employee: {
				id: created.employee.id,
				employeeCode: created.employee.employeeCode,
				name: created.employee.name,
				email: created.employee.email,
				phone: created.employee.phone,
				role: 'ADMIN',
				isActive: created.employee.isActive,
				locationId: created.employee.locationId,
			},
			location: { ...location, id: created.locationId },
		};
	} catch (error) {
		if (error instanceof CreateAdminError) {
			throw error;
		}
		const mapped = mapWriteError(error);
		if (mapped !== null) {
			throw mapped;
		}
		throw error;
	}
}
