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

export async function findEmployeeForLogin(
	database: DatabaseService,
	identifier: string,
): Promise<AuthEmployeeRecord | null> {
	return database.client.employee.findFirst({
		where: {
			OR: [
				{ email: { equals: identifier, mode: 'insensitive' } },
				{ employeeCode: { equals: identifier, mode: 'insensitive' } },
				{ phone: { equals: identifier } },
			],
		},
		select: authEmployeeSelect,
	});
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
