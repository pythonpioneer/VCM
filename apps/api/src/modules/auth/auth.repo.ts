import type { EmployeeRole } from '@vcm/database/client';
import type { DatabaseService } from '#/lib/db/database.ts';

export interface AuthEmployeeRecord {
	id: string;
	employeeCode: string;
	name: string;
	email: string;
	phone: string | null;
	role: EmployeeRole;
	locationId: string | null;
	passwordHash: string;
	isActive: boolean;
}

export type AuthEmployeeProfile = Omit<AuthEmployeeRecord, 'passwordHash' | 'isActive'>;

export interface RefreshTokenRecord {
	id: string;
	employeeId: string;
	expiresAt: Date;
	revokedAt: Date | null;
	employee: AuthEmployeeProfile & { isActive: boolean };
}

const authEmployeeSelect = {
	id: true,
	employeeCode: true,
	name: true,
	email: true,
	phone: true,
	role: true,
	locationId: true,
	passwordHash: true,
	isActive: true,
} as const;

const refreshEmployeeSelect = {
	id: true,
	employeeCode: true,
	name: true,
	email: true,
	phone: true,
	role: true,
	locationId: true,
	isActive: true,
} as const;

// Identifier field precedence when one login identifier matches multiple employees
// (for example one employee's phone equals another employee's email). Email wins,
// then employee code, then phone; ties fall back to the deterministic query order.
// An inactive match is still returned so the caller rejects that account rather
// than silently authenticating as a different active employee.
const LOGIN_MATCH_PRIORITY = ['email', 'employeeCode', 'phone'] as const;

function getLoginMatchPriority(employee: AuthEmployeeRecord, identifier: string): number {
	const normalizedIdentifier = identifier.toLowerCase();

	for (const [index, field] of LOGIN_MATCH_PRIORITY.entries()) {
		const value = employee[field];
		if (value === null) {
			continue;
		}
		const matches =
			field === 'phone' ? value === identifier : value.toLowerCase() === normalizedIdentifier;
		if (matches) {
			return index;
		}
	}

	// The database may match case-insensitively differently than JS for unusual
	// Unicode identifiers; keep the ordered first row as a deterministic fallback.
	return LOGIN_MATCH_PRIORITY.length;
}

function selectLoginMatch(
	employees: readonly AuthEmployeeRecord[],
	identifier: string,
): AuthEmployeeRecord | null {
	let best: AuthEmployeeRecord | null = null;
	let bestPriority = Number.POSITIVE_INFINITY;

	for (const employee of employees) {
		const priority = getLoginMatchPriority(employee, identifier);
		if (priority < bestPriority) {
			best = employee;
			bestPriority = priority;
		}
	}

	return best;
}

export async function findEmployeeForLogin(
	database: DatabaseService,
	identifier: string,
): Promise<AuthEmployeeRecord | null> {
	const candidates: AuthEmployeeRecord[] = await database.client.employee.findMany({
		where: {
			OR: [
				{ email: { equals: identifier, mode: 'insensitive' } },
				{ employeeCode: { equals: identifier, mode: 'insensitive' } },
				{ phone: { equals: identifier } },
			],
		},
		select: authEmployeeSelect,
		// Deterministic tie-break for legacy case-variant duplicates: email,
		// employee code, and phone are each unique at the database level.
		orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
	});

	return selectLoginMatch(candidates, identifier);
}

export async function createRefreshTokenRecord(
	database: DatabaseService,
	input: { employeeId: string; tokenHash: string; expiresAt: Date },
): Promise<void> {
	await database.client.refreshToken.create({
		data: {
			employeeId: input.employeeId,
			tokenHash: input.tokenHash,
			expiresAt: input.expiresAt,
		},
		select: { id: true },
	});
}

export async function findRefreshTokenByHash(
	database: DatabaseService,
	tokenHash: string,
): Promise<RefreshTokenRecord | null> {
	return database.client.refreshToken.findUnique({
		where: { tokenHash },
		select: {
			id: true,
			employeeId: true,
			expiresAt: true,
			revokedAt: true,
			employee: { select: refreshEmployeeSelect },
		},
	});
}

export async function rotateRefreshTokenRecord(
	database: DatabaseService,
	input: {
		oldTokenId: string;
		employeeId: string;
		newTokenHash: string;
		newExpiresAt: Date;
		revokedAt: Date;
	},
): Promise<boolean> {
	return database.client.$transaction(async (tx) => {
		const revoked = await tx.refreshToken.updateMany({
			where: { id: input.oldTokenId, revokedAt: null },
			data: { revokedAt: input.revokedAt },
		});
		if (revoked.count !== 1) {
			return false;
		}

		await tx.refreshToken.create({
			data: {
				employeeId: input.employeeId,
				tokenHash: input.newTokenHash,
				expiresAt: input.newExpiresAt,
			},
		});
		return true;
	});
}

export async function revokeAllRefreshTokensForEmployee(
	database: DatabaseService,
	employeeId: string,
	revokedAt: Date,
): Promise<void> {
	await database.client.refreshToken.updateMany({
		where: { employeeId, revokedAt: null },
		data: { revokedAt },
	});
}

export async function revokeRefreshTokenByHash(
	database: DatabaseService,
	tokenHash: string,
	revokedAt: Date,
): Promise<void> {
	await database.client.refreshToken.updateMany({
		where: { tokenHash, revokedAt: null },
		data: { revokedAt },
	});
}
