import { EmployeeRole } from '@vcm/database/client';
import { describe, expect, it, vi } from 'vitest';
import {
	createFakeDatabaseService,
	type EmployeeFindMany,
} from '../../../__tests__/helpers/database.ts';

const { default: buildApp } = await import('#/app.ts');

const JSON_CONTENT_TYPE = /^application\/json/;

const employeeRow = {
	id: '11111111-1111-4111-8111-111111111111',
	employeeCode: 'ADM-001',
	name: 'Rajesh Menon',
	email: 'admin@vcm.test',
	passwordHash: 'test-password-hash-must-not-leak',
	// biome-ignore lint/nursery/noNull: optional employee phone is stored as SQL NULL.
	phone: null,
	qrCode: '22222222-2222-4222-8222-222222222222',
	role: EmployeeRole.ADMIN,
	// biome-ignore lint/nursery/noNull: global-role employees have no assigned location.
	locationId: null,
	isActive: true,
	createdAt: new Date('2026-12-25T00:00:00.000Z'),
	updatedAt: new Date('2026-12-25T00:05:00.000Z'),
};

const publicEmployee = {
	id: employeeRow.id,
	employeeCode: employeeRow.employeeCode,
	name: employeeRow.name,
	email: employeeRow.email,
	// biome-ignore lint/nursery/noNull: expected response preserves nullable phone.
	phone: null,
	role: EmployeeRole.ADMIN,
	// biome-ignore lint/nursery/noNull: expected response preserves nullable locationId.
	locationId: null,
	isActive: true,
	createdAt: '2026-12-25T00:00:00.000Z',
	updatedAt: '2026-12-25T00:05:00.000Z',
};

describe('employee routes', () => {
	it('returns employees without critical information', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => [employeeRow]);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database });

		try {
			const response = await app.inject({ method: 'GET', url: '/employees' });

			expect(response.statusCode).toBe(200);
			expect(String(response.headers['content-type'])).toMatch(JSON_CONTENT_TYPE);
			expect(response.json()).toEqual([publicEmployee]);
			expect(response.body).not.toContain('passwordHash');
			expect(response.body).not.toContain('qrCode');
			expect(response.body).not.toContain(employeeRow.passwordHash);
			expect(response.body).not.toContain(employeeRow.qrCode);

			expect(employeeFindMany).toHaveBeenCalledTimes(1);
			expect(employeeFindMany.mock.calls[0]?.[0].orderBy).toEqual({
				employeeCode: 'asc',
			});
			expect(employeeFindMany.mock.calls[0]?.[0].select).toEqual({
				id: true,
				employeeCode: true,
				name: true,
				email: true,
				phone: true,
				role: true,
				locationId: true,
				isActive: true,
				createdAt: true,
				updatedAt: true,
			});
		} finally {
			await app.close();
		}
	});

	it('returns an empty list when there are no employees', async () => {
		const employeeFindMany = vi.fn<EmployeeFindMany>(async () => []);
		const database = createFakeDatabaseService({ employeeFindMany });
		const app = await buildApp({ database });

		try {
			const response = await app.inject({ method: 'GET', url: '/employees' });

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual([]);
		} finally {
			await app.close();
		}
	});
});
