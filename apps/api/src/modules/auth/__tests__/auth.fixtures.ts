import { EmployeeRole } from '@vcm/database/client';

// biome-ignore lint/security/noSecrets: fictional phone number for auth tests.
export const TEST_PHONE = '+919876543210';
export const TEST_PASSWORD = 'correct-horse-battery-staple';
export const OLD_REFRESH_TOKEN = 'a'.repeat(64);

export const employeeRow = {
	id: '11111111-1111-4111-8111-111111111111',
	employeeCode: 'ADM-001',
	name: 'Rajesh Menon',
	email: 'admin@vcm.test',
	phone: TEST_PHONE,
	role: EmployeeRole.ADMIN,
	// biome-ignore lint/nursery/noNull: global-role employees have no assigned location.
	locationId: null,
	passwordHash: '',
	isActive: true,
};

export function createStoredRefreshToken(overrides?: {
	revokedAt?: Date | null;
	expiresAt?: Date;
}) {
	return {
		id: '22222222-2222-4222-8222-222222222222',
		employeeId: employeeRow.id,
		expiresAt: overrides?.expiresAt ?? new Date(Date.now() + 60_000),
		// biome-ignore lint/nursery/noNull: active refresh tokens have no revocation timestamp.
		revokedAt: overrides?.revokedAt ?? null,
		employee: {
			id: employeeRow.id,
			employeeCode: employeeRow.employeeCode,
			name: employeeRow.name,
			email: employeeRow.email,
			phone: employeeRow.phone,
			role: employeeRow.role,
			locationId: employeeRow.locationId,
			isActive: true,
		},
	};
}

export function getSetCookies(headers: Record<string, unknown>): string[] {
	const header = headers['set-cookie'];
	if (header === undefined) {
		return [];
	}
	return Array.isArray(header) ? header.map(String) : [String(header)];
}
