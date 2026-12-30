import { EmployeeRole, LocationType, VehicleStatus } from '@vcm/database/client';
import { describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import {
	createFakeDatabaseService,
	type LocationFindUnique,
	type VehicleFindUnique,
} from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';

const { default: buildApp } = await import('#/app.ts');

const employeeId = '11111111-1111-4111-8111-111111111111';
const locationId = '55555555-5555-4555-8555-555555555555';

const vehicleRow = {
	id: '99999999-9999-4999-8999-999999999999',
	vehicleCode: 'VEH-0001',
	chassisNumber: 'DUM-HSP-2024-0001',
	engineNumber: 'DUM-HSP-ENG-0001',
	registrationNumber: 'HR26DUM1001',
	brand: 'Hero',
	model: 'Splendor Plus',
	variant: 'Self Start',
	color: 'Black Silver',
	status: VehicleStatus.PROCURED,
	procurementLocationId: locationId,
	procurementLocation: { name: 'Procurement Point - Gurgaon' },
	registeredById: employeeId,
	registeredBy: { name: 'Rajesh Menon' },
	currentLocationId: locationId,
	currentLocation: { name: 'Procurement Point - Gurgaon' },
	currentCustodianId: null,
	currentCustodian: null,
	createdAt: new Date('2026-12-27T00:00:00.000Z'),
	updatedAt: new Date('2026-12-27T00:05:00.000Z'),
};

const publicVehicle = {
	id: vehicleRow.id,
	vehicleCode: vehicleRow.vehicleCode,
	chassisNumber: vehicleRow.chassisNumber,
	engineNumber: vehicleRow.engineNumber,
	registrationNumber: vehicleRow.registrationNumber,
	brand: vehicleRow.brand,
	model: vehicleRow.model,
	variant: vehicleRow.variant,
	color: vehicleRow.color,
	status: VehicleStatus.PROCURED,
	procurementLocationId: locationId,
	procurementLocationName: 'Procurement Point - Gurgaon',
	registeredById: employeeId,
	registeredByPersonName: 'Rajesh Menon',
	currentLocationId: locationId,
	currentLocationName: 'Procurement Point - Gurgaon',
	currentCustodianId: null,
	currentCustodianName: null,
	createdAt: '2026-12-27T00:00:00.000Z',
	updatedAt: '2026-12-27T00:05:00.000Z',
};

const detailVehicleRow = vehicleRow;
const publicDetailVehicle = publicVehicle;

function createAccessToken(role: EmployeeRole = EmployeeRole.ADMIN): string {
	return signAccessToken(
		{ sub: employeeId, role },
		{ secret: env.JWT_ACCESS_SECRET, ttlSeconds: 900 },
	).token;
}

describe('vehicle routes', () => {
	it('returns vehicles for an authorized employee', async () => {
		const vehicleFindMany = vi.fn(async () => [vehicleRow]);
		const vehicleCount = vi.fn(async () => 1);
		const database = createFakeDatabaseService({ vehicleFindMany, vehicleCount } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/vehicles',
				headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({ vehicles: [publicVehicle], total: 1 });
			expect(vehicleFindMany).toHaveBeenCalledWith({
				where: {},
				select: {
					id: true,
					vehicleCode: true,
					chassisNumber: true,
					engineNumber: true,
					registrationNumber: true,
					brand: true,
					model: true,
					variant: true,
					color: true,
					status: true,
					procurementLocationId: true,
					procurementLocation: { select: { name: true } },
					registeredById: true,
					registeredBy: { select: { name: true } },
					currentLocationId: true,
					currentLocation: { select: { name: true } },
					currentCustodianId: true,
					currentCustodian: { select: { name: true } },
					createdAt: true,
					updatedAt: true,
				},
				orderBy: [{ createdAt: 'desc' }],
			});
			expect(vehicleCount).toHaveBeenCalledWith({ where: {} });
		} finally {
			await app.close();
		}
	});

	it('rejects list for role without vehicle read-any permission', async () => {
		const vehicleFindMany = vi.fn(async () => [vehicleRow]);
		const vehicleCount = vi.fn(async () => 1);
		const database = createFakeDatabaseService({ vehicleFindMany, vehicleCount } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/vehicles',
				headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.VIEWER)}` },
			});

			expect(response.statusCode).toBe(403);
			expect(vehicleFindMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('applies search, location, added-by, date and sort filters', async () => {
		const vehicleFindMany = vi.fn(async () => [vehicleRow]);
		const vehicleCount = vi.fn(async () => 1);
		const database = createFakeDatabaseService({ vehicleFindMany, vehicleCount } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/vehicles?search=hero&locationCode=WH-GGN&locationName=Warehouse&addedBy=Rajesh&addedFrom=2026-12-01T00:00:00.000Z&addedTo=2026-12-31T23:59:59.000Z&sortBy=vehicleName&sortOrder=asc',
				headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
			});

			expect(response.statusCode).toBe(200);
			expect(vehicleFindMany).toHaveBeenCalledWith({
				where: {
					AND: [
						{},
						{
							OR: [
								{ brand: { contains: 'hero', mode: 'insensitive' } },
								{ model: { contains: 'hero', mode: 'insensitive' } },
								{ variant: { contains: 'hero', mode: 'insensitive' } },
								{ vehicleCode: { contains: 'hero', mode: 'insensitive' } },
								{ chassisNumber: { contains: 'hero', mode: 'insensitive' } },
								{ engineNumber: { contains: 'hero', mode: 'insensitive' } },
								{ registrationNumber: { contains: 'hero', mode: 'insensitive' } },
							],
						},
						{
							currentLocation: {
								is: {
									code: { equals: 'WH-GGN', mode: 'insensitive' },
									name: { contains: 'Warehouse', mode: 'insensitive' },
								},
							},
						},
						{
							registeredBy: {
								is: { name: { contains: 'Rajesh', mode: 'insensitive' } },
							},
						},
						{
							createdAt: {
								gte: new Date('2026-12-01T00:00:00.000Z'),
								lte: new Date('2026-12-31T23:59:59.000Z'),
							},
						},
					],
				},
				select: expect.any(Object),
				orderBy: [
					{ brand: 'asc' },
					{ model: 'asc' },
					{ variant: 'asc' },
					{ createdAt: 'desc' },
				],
			});
			expect(vehicleCount).toHaveBeenCalledWith({
				where: expect.objectContaining({ AND: expect.any(Array) }),
			});
		} finally {
			await app.close();
		}
	});

	it('caches repeated vehicle list requests for same scope and filters', async () => {
		const vehicleFindMany = vi.fn(async () => [vehicleRow]);
		const vehicleCount = vi.fn(async () => 1);
		const database = createFakeDatabaseService({ vehicleFindMany, vehicleCount } as never);
		const redis = createFakeRedisService();
		const app = await buildApp({ database, redis });

		try {
			const headers = { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` };
			const first = await app.inject({
				method: 'GET',
				url: '/vehicles?search=hero',
				headers,
			});
			const second = await app.inject({
				method: 'GET',
				url: '/vehicles?search=hero',
				headers,
			});

			expect(first.statusCode).toBe(200);
			expect(second.statusCode).toBe(200);
			expect(vehicleFindMany).toHaveBeenCalledTimes(1);
			expect(vehicleCount).toHaveBeenCalledTimes(1);
			expect(redis.setCalls).toHaveLength(1);
		} finally {
			await app.close();
		}
	});

	it('returns 400 for invalid added date range', async () => {
		const vehicleFindMany = vi.fn(async () => [vehicleRow]);
		const vehicleCount = vi.fn(async () => 1);
		const database = createFakeDatabaseService({ vehicleFindMany, vehicleCount } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/vehicles?addedFrom=2026-12-31T00:00:00.000Z&addedTo=2026-12-01T00:00:00.000Z',
				headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
			});

			expect(response.statusCode).toBe(400);
			expect(vehicleFindMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('creates a vehicle for admin and records registrar', async () => {
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => ({
			id: locationId,
			type: LocationType.PROCUREMENT_POINT,
			isActive: true,
		}));
		const vehicleCreate = vi.fn(async (args: { data: Record<string, unknown> }) => ({
			...detailVehicleRow,
			...args.data,
			currentCustodian: null,
		}));
		const database = createFakeDatabaseService({ locationFindUnique, vehicleCreate } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/vehicles',
				headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
				payload: {
					vehicleCode: 'veh-0011',
					chassisNumber: 'dum-test-0011',
					engineNumber: 'dum-eng-0011',
					registrationNumber: 'hr26dum1011',
					brand: 'Hero',
					model: 'Splendor Plus',
					variant: 'Standard',
					color: 'Blue',
					procurementLocationId: locationId,
				},
			});

			expect(response.statusCode).toBe(201);
			expect(response.json()).toEqual({
				...publicDetailVehicle,
				vehicleCode: 'VEH-0011',
				chassisNumber: 'DUM-TEST-0011',
				engineNumber: 'DUM-ENG-0011',
				registrationNumber: 'HR26DUM1011',
				variant: 'Standard',
				color: 'Blue',
			});
			expect(vehicleCreate).toHaveBeenCalledTimes(1);
			const createArgs = vehicleCreate.mock.calls[0]?.[0] as {
				data: Record<string, unknown>;
				select: Record<string, boolean>;
			};
			expect(createArgs.data.vehicleCode).toBe('VEH-0011');
			expect(createArgs.data.chassisNumber).toBe('DUM-TEST-0011');
			expect(createArgs.data.engineNumber).toBe('DUM-ENG-0011');
			expect(createArgs.data.registrationNumber).toBe('HR26DUM1011');
			expect(createArgs.data.registeredById).toBe(employeeId);
			// Custody invariant: procurement location holds the vehicle; registrar is not a custodian.
			expect(createArgs.data.currentLocationId).toBe(locationId);
			expect(createArgs.data.currentCustodianId).toBeNull();
		} finally {
			await app.close();
		}
	});

	it('rejects non-alphanumeric registration numbers when creating a vehicle', async () => {
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => ({
			id: locationId,
			type: LocationType.PROCUREMENT_POINT,
			isActive: true,
		}));
		const vehicleCreate = vi.fn(async () => vehicleRow);
		const database = createFakeDatabaseService({ locationFindUnique, vehicleCreate } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const responses = await Promise.all(
				['HR26-DUM-1011', 'HR26 DUM 1011', 'AB'].map((registrationNumber) =>
					app.inject({
						method: 'POST',
						url: '/vehicles',
						headers: {
							authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}`,
						},
						payload: {
							vehicleCode: 'VEH-0011',
							chassisNumber: 'DUM-TEST-0011',
							registrationNumber,
							brand: 'Hero',
							model: 'Splendor Plus',
							procurementLocationId: locationId,
						},
					}),
				),
			);
			for (const response of responses) {
				expect(response.statusCode).toBe(400);
			}
			expect(vehicleCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects create for non-authorized role', async () => {
		const vehicleCreate = vi.fn(async () => vehicleRow);
		const database = createFakeDatabaseService({ vehicleCreate } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/vehicles',
				headers: {
					authorization: `Bearer ${createAccessToken(EmployeeRole.WAREHOUSE_EMPLOYEE)}`,
				},
				payload: {
					vehicleCode: 'VEH-0012',
					chassisNumber: 'DUM-TEST-0012',
					brand: 'TVS',
					model: 'Raider 125',
					procurementLocationId: locationId,
				},
			});

			expect(response.statusCode).toBe(403);
			expect(vehicleCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 400 when procurement location is missing or inactive', async () => {
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => null);
		const vehicleCreate = vi.fn(async () => vehicleRow);
		const database = createFakeDatabaseService({ locationFindUnique, vehicleCreate } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/vehicles',
				headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
				payload: {
					vehicleCode: 'VEH-0013',
					chassisNumber: 'DUM-TEST-0013',
					brand: 'Bajaj',
					model: 'Pulsar 125',
					procurementLocationId: locationId,
				},
			});

			expect(response.statusCode).toBe(400);
			expect(vehicleCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('returns 409 on duplicate vehicle identifiers', async () => {
		const locationFindUnique = vi.fn<LocationFindUnique>(async () => ({
			id: locationId,
			type: LocationType.YARD,
			isActive: true,
		}));
		const vehicleCreate = vi.fn(async () => {
			throw { code: 'P2002' };
		});
		const database = createFakeDatabaseService({ locationFindUnique, vehicleCreate } as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/vehicles',
				headers: {
					authorization: `Bearer ${createAccessToken(EmployeeRole.OPERATIONS_MANAGER)}`,
				},
				payload: {
					vehicleCode: 'VEH-0014',
					chassisNumber: 'DUM-TEST-0014',
					brand: 'Honda',
					model: 'Shine 125',
					procurementLocationId: locationId,
				},
			});

			expect(response.statusCode).toBe(409);
		} finally {
			await app.close();
		}
	});
});

it('returns vehicle details by id for an authorized employee', async () => {
	const vehicleFindUnique = vi.fn<VehicleFindUnique>(async () => detailVehicleRow);
	const database = createFakeDatabaseService({ vehicleFindUnique } as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });

	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/${vehicleRow.id}`,
			headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
		});

		expect(response.statusCode).toBe(200);
		expect(response.json()).toEqual(publicDetailVehicle);
		expect(vehicleFindUnique).toHaveBeenCalledWith({
			where: { id: vehicleRow.id },
			select: {
				id: true,
				vehicleCode: true,
				chassisNumber: true,
				engineNumber: true,
				registrationNumber: true,
				brand: true,
				model: true,
				variant: true,
				color: true,
				status: true,
				procurementLocationId: true,
				procurementLocation: { select: { name: true } },
				registeredById: true,
				registeredBy: { select: { name: true } },
				currentLocationId: true,
				currentLocation: { select: { name: true } },
				currentCustodianId: true,
				currentCustodian: { select: { name: true } },
				createdAt: true,
				updatedAt: true,
			},
		});
	} finally {
		await app.close();
	}
});

it('returns 404 when vehicle does not exist', async () => {
	const vehicleFindUnique = vi.fn<VehicleFindUnique>(async () => null);
	const database = createFakeDatabaseService({ vehicleFindUnique } as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });

	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/${vehicleRow.id}`,
			headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
		});

		expect(response.statusCode).toBe(404);
	} finally {
		await app.close();
	}
});

it('rejects vehicle detail for role without vehicle read-any permission', async () => {
	const vehicleFindUnique = vi.fn<VehicleFindUnique>(async () => detailVehicleRow);
	const database = createFakeDatabaseService({ vehicleFindUnique } as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });

	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/${vehicleRow.id}`,
			headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.VIEWER)}` },
		});

		expect(response.statusCode).toBe(403);
		expect(vehicleFindUnique).not.toHaveBeenCalled();
	} finally {
		await app.close();
	}
});

it('returns the vehicle QR payload via legacy vehicle route for admin/OM', async () => {
	const vehicleFindFirst = vi.fn(async () => ({ id: vehicleRow.id }));
	const database = createFakeDatabaseService({ vehicleFindFirst } as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });
	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/registration/${vehicleRow.registrationNumber}/qr`,
			headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
		});
		expect(response.statusCode).toBe(200);
		expect(response.json()).toEqual({ qrCode: vehicleRow.id });
	} finally {
		await app.close();
	}
});

it('rejects non-alphanumeric registration numbers on QR and history lookups', async () => {
	const vehicleFindFirst = vi.fn(async () => ({ id: vehicleRow.id }));
	const database = createFakeDatabaseService({ vehicleFindFirst } as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });
	const headers = { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` };
	try {
		const invalidRegistrationNumbers = ['HR26-DUM-1001', 'HR26 DUM 1001', 'AB'];
		const responses = await Promise.all(
			invalidRegistrationNumbers.flatMap((registrationNumber) => [
				app.inject({
					method: 'GET',
					url: `/vehicles/registration/${registrationNumber}/qr`,
					headers,
				}),
				app.inject({
					method: 'GET',
					url: `/vehicles/registration/${registrationNumber}/history`,
					headers,
				}),
			]),
		);
		for (const response of responses) {
			expect(response.statusCode).toBe(400);
		}
		expect(vehicleFindFirst).not.toHaveBeenCalled();
	} finally {
		await app.close();
	}
});

it('returns 400 for invalid vehicle id param', async () => {
	const vehicleFindUnique = vi.fn<VehicleFindUnique>(async () => detailVehicleRow);
	const database = createFakeDatabaseService({ vehicleFindUnique } as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });

	try {
		const response = await app.inject({
			method: 'GET',
			url: '/vehicles/not-a-uuid',
			headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
		});

		expect(response.statusCode).toBe(400);
		expect(vehicleFindUnique).not.toHaveBeenCalled();
	} finally {
		await app.close();
	}
});

it('returns full vehicle history for admin/ops by id', async () => {
	const vehicleFindUnique = vi.fn(async () => ({
		id: vehicleRow.id,
		vehicleCode: vehicleRow.vehicleCode,
		registrationNumber: vehicleRow.registrationNumber,
		status: vehicleRow.status,
	}));
	const movementFindMany = vi.fn(async () => [
		{
			id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
			handoverId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
			medium: 'RUNNER',
			logisticServiceVehicleNumber: null,
			fromType: 'LOCATION',
			fromLocation: {
				id: locationId,
				code: 'PROC-GGN',
				name: 'Procurement Point - Gurgaon',
				type: LocationType.PROCUREMENT_POINT,
			},
			fromEmployee: null,
			toType: 'EMPLOYEE',
			toLocation: null,
			toEmployee: {
				id: '22222222-2222-4222-8222-222222222222',
				employeeCode: 'RN-001',
				name: 'Runner One',
			},
			initiatedBy: { id: employeeId, employeeCode: 'ADM-001', name: 'Rajesh Menon' },
			acceptedBy: {
				id: '22222222-2222-4222-8222-222222222222',
				employeeCode: 'RN-001',
				name: 'Runner One',
			},
			remarks: 'pickup',
			movedAt: new Date('2026-12-27T01:00:00.000Z'),
		},
	]);
	const statusFindMany = vi.fn(async () => [
		{
			id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
			handoverId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
			fromStatus: VehicleStatus.PROCURED,
			toStatus: VehicleStatus.IN_TRANSIT,
			changedBy: {
				id: '22222222-2222-4222-8222-222222222222',
				employeeCode: 'RN-001',
				name: 'Runner One',
			},
			changedAt: new Date('2026-12-27T01:00:00.000Z'),
		},
	]);
	const handoverFindMany = vi.fn(async () => [
		{
			id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
			status: 'ACCEPTED',
			medium: 'RUNNER',
			logisticServiceVehicleNumber: null,
			fromType: 'LOCATION',
			fromLocation: {
				id: locationId,
				code: 'PROC-GGN',
				name: 'Procurement Point - Gurgaon',
				type: LocationType.PROCUREMENT_POINT,
			},
			fromEmployee: null,
			toType: 'EMPLOYEE',
			toLocation: null,
			toEmployee: {
				id: '22222222-2222-4222-8222-222222222222',
				employeeCode: 'RN-001',
				name: 'Runner One',
			},
			targetLocation: {
				id: '55555555-5555-4555-8555-555555555556',
				code: 'STR-GGN',
				name: 'Store - Gurgaon',
				type: LocationType.STORE,
			},
			initiatedBy: { id: employeeId, employeeCode: 'ADM-001', name: 'Rajesh Menon' },
			respondedBy: {
				id: '22222222-2222-4222-8222-222222222222',
				employeeCode: 'RN-001',
				name: 'Runner One',
			},
			remarks: 'pickup',
			expiresAt: new Date('2026-12-27T00:10:00.000Z'),
			createdAt: new Date('2026-12-27T00:00:00.000Z'),
			respondedAt: new Date('2026-12-27T01:00:00.000Z'),
		},
	]);
	const database = createFakeDatabaseService({
		vehicleFindUnique,
		vehicleMovementFindMany: movementFindMany,
		vehicleStatusHistoryFindMany: statusFindMany,
		vehicleHandoverFindMany: handoverFindMany,
	} as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });
	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/${vehicleRow.id}/history`,
			headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
		});
		expect(response.statusCode).toBe(200);
		const body = response.json();
		expect(body.vehicle).toEqual({
			id: vehicleRow.id,
			vehicleCode: vehicleRow.vehicleCode,
			registrationNumber: vehicleRow.registrationNumber,
			status: vehicleRow.status,
		});
		expect(body.movements).toHaveLength(1);
		expect(body.movements[0].movedAt).toBe('2026-12-27T01:00:00.000Z');
		expect(body.statusHistory[0].fromStatus).toBe(VehicleStatus.PROCURED);
		expect(body.handovers[0].status).toBe('ACCEPTED');
		expect(movementFindMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { vehicleId: vehicleRow.id },
				orderBy: [{ movedAt: 'desc' }, { id: 'desc' }],
			}),
		);
		expect(statusFindMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { vehicleId: vehicleRow.id },
				orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
			}),
		);
		expect(handoverFindMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { vehicleId: vehicleRow.id },
				orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
			}),
		);
	} finally {
		await app.close();
	}
});

it('returns full vehicle history by registration number (case-insensitive lookup)', async () => {
	const vehicleFindFirst = vi.fn(async () => ({
		id: vehicleRow.id,
		vehicleCode: vehicleRow.vehicleCode,
		registrationNumber: vehicleRow.registrationNumber,
		status: vehicleRow.status,
	}));
	const database = createFakeDatabaseService({
		vehicleFindFirst,
		vehicleMovementFindMany: vi.fn(async () => []),
		vehicleStatusHistoryFindMany: vi.fn(async () => []),
		vehicleHandoverFindMany: vi.fn(async () => []),
	} as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });
	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/registration/${vehicleRow.registrationNumber?.toLowerCase()}/history`,
			headers: {
				authorization: `Bearer ${createAccessToken(EmployeeRole.OPERATIONS_MANAGER)}`,
			},
		});
		expect(response.statusCode).toBe(200);
		expect(response.json().vehicle.id).toBe(vehicleRow.id);
		expect(vehicleFindFirst).toHaveBeenCalledWith(
			expect.objectContaining({
				where: {
					registrationNumber: {
						equals: vehicleRow.registrationNumber,
						mode: 'insensitive',
					},
				},
			}),
		);
	} finally {
		await app.close();
	}
});

it('rejects vehicle history for roles without vehicle:read:history', async () => {
	const vehicleFindUnique = vi.fn(async () => vehicleRow);
	const database = createFakeDatabaseService({ vehicleFindUnique } as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });
	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/${vehicleRow.id}/history`,
			headers: {
				authorization: `Bearer ${createAccessToken(EmployeeRole.WAREHOUSE_EMPLOYEE)}`,
			},
		});
		expect(response.statusCode).toBe(403);
		expect(vehicleFindUnique).not.toHaveBeenCalled();
	} finally {
		await app.close();
	}
});

it('returns 404 when vehicle history target is missing', async () => {
	const vehicleFindUnique = vi.fn(async () => null);
	const database = createFakeDatabaseService({
		vehicleFindUnique,
		vehicleMovementFindMany: vi.fn(async () => []),
		vehicleStatusHistoryFindMany: vi.fn(async () => []),
		vehicleHandoverFindMany: vi.fn(async () => []),
	} as never);
	const app = await buildApp({ database, redis: createFakeRedisService() });
	try {
		const response = await app.inject({
			method: 'GET',
			url: `/vehicles/${vehicleRow.id}/history`,
			headers: { authorization: `Bearer ${createAccessToken(EmployeeRole.ADMIN)}` },
		});
		expect(response.statusCode).toBe(404);
	} finally {
		await app.close();
	}
});
