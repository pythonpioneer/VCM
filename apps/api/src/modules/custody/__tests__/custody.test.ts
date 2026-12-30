import {
	CustodyType,
	EmployeeRole,
	HandoverMedium,
	HandoverStatus,
	LocationType,
	VehicleStatus,
} from '@vcm/database/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '#/config/env/env.ts';
import { signAccessToken } from '#/lib/auth/jwt.ts';
import {
	createFakeDatabaseService,
	type VehicleHandoverCreate,
	type VehicleHandoverFindFirst,
	type VehicleHandoverFindMany,
	type VehicleUpdateMany,
} from '../../../__tests__/helpers/database.ts';
import { createFakeRedisService } from '../../../__tests__/helpers/redis.ts';
import type { HandoverRecord, PendingHandoverRecord } from '../custody.repo.ts';
import { deriveVehicleStatusForLocationType, HANDOVER_TTL_MS } from '../custody.service.ts';

const { default: buildApp } = await import('#/app.ts');

const adminId = '11111111-1111-4111-8111-111111111111';
const operationsManagerId = '12121212-1212-4212-8212-121212121212';
const runnerId = '22222222-2222-4222-8222-222222222222';
const otherRunnerId = '23232323-2323-4223-8232-232323232323';
const vehicleId = '33333333-3333-4333-8333-333333333333';
const originWarehouseId = '44444444-4444-4444-8444-444444444444';
const destinationStoreId = '55555555-5555-4555-8555-555555555555';
const destinationWorkshopId = '56565656-5656-4565-8565-565656565656';
const warehouseEmployeeId = '66666666-6666-4666-8666-666666666666';
const otherWarehouseEmployeeId = '67676767-6767-4667-8767-676767676767';
const handoverId = '77777777-7777-4777-8777-777777777777';

function token(sub: string, role: EmployeeRole, locationId: string | null = null): string {
	return signAccessToken(
		{ sub, role, locationId },
		{ secret: env.JWT_ACCESS_SECRET, ttlSeconds: 900 },
	).token;
}

function makeHandover(overrides: Partial<HandoverRecord> = {}): HandoverRecord {
	const now = new Date();
	return {
		id: handoverId,
		vehicleId,
		medium: HandoverMedium.RUNNER,
		logisticServiceVehicleNumber: null,
		fromType: CustodyType.LOCATION,
		fromLocationId: originWarehouseId,
		fromEmployeeId: null,
		toType: CustodyType.EMPLOYEE,
		toLocationId: null,
		toEmployeeId: runnerId,
		targetLocationId: destinationStoreId,
		initiatedById: adminId,
		respondedById: null,
		status: HandoverStatus.PENDING,
		remarks: 'needs delivery',
		expiresAt: new Date(now.getTime() + HANDOVER_TTL_MS),
		createdAt: now,
		respondedAt: null,
		...overrides,
	};
}

function makePendingHandoverRow(
	overrides: Partial<PendingHandoverRecord> = {},
): PendingHandoverRecord {
	const {
		vehicle: vehicleOverride,
		fromLocation: fromLocationOverride,
		toLocation: toLocationOverride,
		targetLocation: targetLocationOverride,
		toEmployee: toEmployeeOverride,
		initiatedBy: initiatedByOverride,
		...handoverOverrides
	} = overrides;

	return {
		...makeHandover(handoverOverrides),
		vehicle: vehicleOverride ?? {
			id: vehicleId,
			vehicleCode: 'VEH-001',
			brand: 'Maruti',
			model: 'Swift',
			variant: 'VXi',
			color: 'White',
			registrationNumber: 'DL01TEST',
			status: VehicleStatus.IN_INVENTORY,
		},
		fromLocation:
			fromLocationOverride === undefined
				? {
						id: originWarehouseId,
						code: 'WH-GGN',
						name: 'Warehouse Gurugram',
						type: LocationType.WAREHOUSE,
					}
				: fromLocationOverride,
		toLocation: toLocationOverride ?? null,
		targetLocation:
			targetLocationOverride === undefined
				? {
						id: destinationStoreId,
						code: 'ST-GGN',
						name: 'Store Gurugram',
						type: LocationType.STORE,
					}
				: targetLocationOverride,
		toEmployee:
			toEmployeeOverride === undefined
				? { id: runnerId, employeeCode: 'RN-001', name: 'Runner One' }
				: toEmployeeOverride,
		initiatedBy: initiatedByOverride ?? {
			id: adminId,
			employeeCode: 'ADM-001',
			name: 'Admin User',
		},
	};
}

describe('custody handover routes', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('dispatches a location to runner handover using scanned ids', async () => {
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: originWarehouseId,
			currentCustodianId: null,
		}));
		const employeeFindUnique = vi.fn(async () => ({
			id: runnerId,
			role: EmployeeRole.RUNNER,
			isActive: true,
		}));
		const locationFindUnique = vi.fn(async () => ({
			id: destinationStoreId,
			type: LocationType.STORE,
			isActive: true,
		}));
		const vehicleFindFirst = vi.fn(async () => null);
		const vehicleHandoverFindFirst = vi.fn<VehicleHandoverFindFirst>(async () => null);
		const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 0 }));
		const vehicleHandoverCreate = vi.fn<VehicleHandoverCreate>(async (args) => ({
			id: handoverId,
			vehicleId: args.data.vehicleId,
			medium: args.data.medium,
			logisticServiceVehicleNumber: args.data.logisticServiceVehicleNumber,
			fromType: args.data.fromType,
			fromLocationId: args.data.fromLocationId,
			fromEmployeeId: args.data.fromEmployeeId,
			toType: args.data.toType,
			toLocationId: args.data.toLocationId,
			toEmployeeId: args.data.toEmployeeId,
			targetLocationId: args.data.targetLocationId,
			initiatedById: args.data.initiatedById,
			respondedById: null,
			status: HandoverStatus.PENDING,
			remarks: args.data.remarks,
			expiresAt: args.data.expiresAt,
			createdAt: new Date(),
			respondedAt: null,
		}));

		const database = createFakeDatabaseService({
			vehicleFindUnique,
			employeeFindUnique,
			locationFindUnique,
			vehicleFindFirst,
			vehicleHandoverFindFirst,
			vehicleHandoverUpdateMany,
			vehicleHandoverCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });
		const before = Date.now();

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: {
					authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
				},
				payload: {
					vehicleId,
					runnerId,
					destinationLocationId: destinationStoreId,
					remarks: '  needs delivery  ',
				},
			});
			const after = Date.now();

			expect(response.statusCode).toBe(201);
			expect(response.json()).toMatchObject({
				success: true,
				data: {
					id: handoverId,
					vehicleId,
					medium: 'RUNNER',
					logisticServiceVehicleNumber: null,
					status: 'PENDING',
					fromType: 'LOCATION',
					fromLocationId: originWarehouseId,
					toType: 'EMPLOYEE',
					toEmployeeId: runnerId,
					targetLocationId: destinationStoreId,
					initiatedById: warehouseEmployeeId,
				},
			});
			expect(vehicleHandoverUpdateMany).toHaveBeenCalledWith({
				where: {
					vehicleId,
					status: HandoverStatus.PENDING,
					expiresAt: { lte: expect.any(Date) },
				},
				data: { status: HandoverStatus.EXPIRED },
			});
			const createArgs = vehicleHandoverCreate.mock.calls[0]?.[0];
			expect(createArgs?.data).toMatchObject({
				vehicleId,
				medium: HandoverMedium.RUNNER,
				logisticServiceVehicleNumber: null,
				fromType: CustodyType.LOCATION,
				fromLocationId: originWarehouseId,
				fromEmployeeId: null,
				toType: CustodyType.EMPLOYEE,
				toLocationId: null,
				toEmployeeId: runnerId,
				targetLocationId: destinationStoreId,
				initiatedById: warehouseEmployeeId,
				remarks: 'needs delivery',
				status: HandoverStatus.PENDING,
			});
			const expiry = createArgs?.data.expiresAt as Date;
			expect(expiry.getTime()).toBeGreaterThanOrEqual(before + HANDOVER_TTL_MS);
			expect(expiry.getTime()).toBeLessThanOrEqual(after + HANDOVER_TTL_MS);
		} finally {
			await app.close();
		}
	});

	it('dispatches a runner handover by alphanumeric RC number', async () => {
		const vehicleFindUnique = vi.fn(async () => null);
		const employeeFindUnique = vi.fn(async () => ({
			id: runnerId,
			role: EmployeeRole.RUNNER,
			isActive: true,
		}));
		const locationFindUnique = vi.fn(async () => ({
			id: destinationStoreId,
			type: LocationType.STORE,
			isActive: true,
		}));
		// First vehicle.findFirst resolves the RC; later lookups (runner custody,
		// pending handover guards) see no conflicting vehicle.
		const vehicleFindFirst = vi
			.fn()
			.mockResolvedValueOnce({
				id: vehicleId,
				status: VehicleStatus.IN_INVENTORY,
				currentLocationId: originWarehouseId,
				currentCustodianId: null,
			})
			.mockResolvedValue(null);
		const vehicleHandoverFindFirst = vi.fn<VehicleHandoverFindFirst>(async () => null);
		const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 0 }));
		const vehicleHandoverCreate = vi.fn<VehicleHandoverCreate>(async (args) => ({
			id: handoverId,
			vehicleId: args.data.vehicleId,
			medium: args.data.medium,
			logisticServiceVehicleNumber: args.data.logisticServiceVehicleNumber,
			fromType: args.data.fromType,
			fromLocationId: args.data.fromLocationId,
			fromEmployeeId: args.data.fromEmployeeId,
			toType: args.data.toType,
			toLocationId: args.data.toLocationId,
			toEmployeeId: args.data.toEmployeeId,
			targetLocationId: args.data.targetLocationId,
			initiatedById: args.data.initiatedById,
			respondedById: null,
			status: HandoverStatus.PENDING,
			remarks: args.data.remarks,
			expiresAt: args.data.expiresAt,
			createdAt: new Date(),
			respondedAt: null,
		}));

		const database = createFakeDatabaseService({
			vehicleFindUnique,
			employeeFindUnique,
			locationFindUnique,
			vehicleFindFirst,
			vehicleHandoverFindFirst,
			vehicleHandoverUpdateMany,
			vehicleHandoverCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: {
					authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
				},
				payload: {
					registrationNumber: 'ka01ab1234',
					runnerId,
					destinationLocationId: destinationStoreId,
				},
			});

			expect(response.statusCode).toBe(201);
			expect(response.json()).toMatchObject({
				success: true,
				data: {
					vehicleId,
					medium: 'RUNNER',
					status: 'PENDING',
					fromLocationId: originWarehouseId,
					toEmployeeId: runnerId,
				},
			});
			expect(vehicleFindFirst).toHaveBeenNthCalledWith(
				1,
				expect.objectContaining({
					where: {
						registrationNumber: {
							equals: 'KA01AB1234',
							mode: 'insensitive',
						},
					},
				}),
			);
			expect(vehicleFindUnique).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects dispatch with invalid, missing, or duplicate vehicle identifiers', async () => {
		const vehicleFindUnique = vi.fn(async () => null);
		const vehicleFindFirst = vi.fn(async () => null);
		const database = createFakeDatabaseService({
			vehicleFindUnique,
			vehicleFindFirst,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });
		const headers = {
			authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
		};
		const basePayload = {
			runnerId,
			destinationLocationId: destinationStoreId,
		};

		try {
			const invalidIdentifierResponses = await Promise.all(
				['KA-01-AB-1234', 'KA 01 AB 1234', 'AB'].map((registrationNumber) =>
					app.inject({
						method: 'POST',
						url: '/custody/handovers',
						headers,
						payload: { ...basePayload, registrationNumber },
					}),
				),
			);
			for (const response of invalidIdentifierResponses) {
				expect(response.statusCode).toBe(400);
			}

			const missing = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers,
				payload: basePayload,
			});
			expect(missing.statusCode).toBe(400);

			const duplicates = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers,
				payload: { ...basePayload, vehicleId, registrationNumber: 'KA01AB1234' },
			});
			expect(duplicates.statusCode).toBe(400);

			const unknown = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers,
				payload: { ...basePayload, registrationNumber: 'KA01AB9999' },
			});
			expect(unknown.statusCode).toBe(404);
			expect(vehicleFindUnique).not.toHaveBeenCalled();
			expect(vehicleFindFirst).toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('dispatches a logistic service handover and marks the vehicle in transit', async () => {
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: originWarehouseId,
			currentCustodianId: null,
		}));
		const employeeFindUnique = vi.fn(async () => ({
			id: runnerId,
			role: EmployeeRole.RUNNER,
			isActive: true,
		}));
		const locationFindUnique = vi.fn(async () => ({
			id: destinationStoreId,
			type: LocationType.STORE,
			isActive: true,
		}));
		const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 0 }));
		const vehicleHandoverCreate = vi.fn<VehicleHandoverCreate>(async (args) => ({
			...makeHandover(),
			...args.data,
			id: handoverId,
			status: HandoverStatus.PENDING,
			respondedById: null,
			respondedAt: null,
			createdAt: new Date(),
		}));
		const vehicleUpdateMany = vi.fn<VehicleUpdateMany>(async () => ({ count: 1 }));
		const vehicleStatusHistoryCreate = vi.fn(async () => ({}));
		const redis = createFakeRedisService();
		const cachedListKey = 'vehicles:list:v1:cached-test';
		redis.store.set(cachedListKey, '{}');
		redis.store.set('unrelated:key', 'keep');

		const database = createFakeDatabaseService({
			vehicleFindUnique,
			employeeFindUnique,
			locationFindUnique,
			vehicleHandoverUpdateMany,
			vehicleHandoverCreate,
			vehicleUpdateMany,
			vehicleStatusHistoryCreate,
		} as never);
		const app = await buildApp({ database, redis });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: {
					authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
				},
				payload: {
					vehicleId,
					medium: 'LOGISTIC_SERVICE',
					logisticServiceVehicleNumber: '  TRK-42  ',
					destinationLocationId: destinationStoreId,
				},
			});

			expect(response.statusCode).toBe(201);
			expect(response.json()).toMatchObject({
				success: true,
				data: {
					id: handoverId,
					vehicleId,
					medium: 'LOGISTIC_SERVICE',
					logisticServiceVehicleNumber: 'TRK-42',
					status: 'PENDING',
					fromType: 'LOCATION',
					fromLocationId: originWarehouseId,
					fromEmployeeId: null,
					toType: 'LOCATION',
					toLocationId: destinationStoreId,
					toEmployeeId: null,
					targetLocationId: destinationStoreId,
					expiresAt: null,
				},
			});
			expect(employeeFindUnique).not.toHaveBeenCalled();
			expect(vehicleHandoverCreate.mock.calls[0]?.[0].data).toMatchObject({
				vehicleId,
				medium: HandoverMedium.LOGISTIC_SERVICE,
				logisticServiceVehicleNumber: 'TRK-42',
				fromType: CustodyType.LOCATION,
				fromLocationId: originWarehouseId,
				toType: CustodyType.LOCATION,
				toLocationId: destinationStoreId,
				targetLocationId: destinationStoreId,
				expiresAt: null,
			});
			expect(vehicleUpdateMany).toHaveBeenCalledWith({
				where: {
					id: vehicleId,
					status: { not: VehicleStatus.SOLD },
					currentLocationId: originWarehouseId,
					currentCustodianId: null,
				},
				data: { status: VehicleStatus.IN_TRANSIT },
			});
			expect(vehicleStatusHistoryCreate).toHaveBeenCalledWith({
				data: expect.objectContaining({
					vehicleId,
					handoverId,
					fromStatus: VehicleStatus.IN_INVENTORY,
					toStatus: VehicleStatus.IN_TRANSIT,
					changedById: warehouseEmployeeId,
				}),
			});
			expect(redis.deletedKeys).toContain(cachedListKey);
			expect(redis.store.has('unrelated:key')).toBe(true);
		} finally {
			await app.close();
		}
	});

	it('prefers runner when both transport options are provided', async () => {
		const employeeFindUnique = vi.fn(async () => ({
			id: runnerId,
			role: EmployeeRole.RUNNER,
			isActive: true,
		}));
		const vehicleHandoverCreate = vi.fn<VehicleHandoverCreate>(async (args) => ({
			...makeHandover(),
			...args.data,
			id: handoverId,
			status: HandoverStatus.PENDING,
			respondedById: null,
			respondedAt: null,
			createdAt: new Date(),
		}));
		const vehicleUpdateMany = vi.fn(async () => ({ count: 1 }));
		const vehicleStatusHistoryCreate = vi.fn(async () => ({}));
		const database = createFakeDatabaseService({
			vehicleFindUnique: vi.fn(async () => ({
				id: vehicleId,
				status: VehicleStatus.IN_INVENTORY,
				currentLocationId: originWarehouseId,
				currentCustodianId: null,
			})),
			employeeFindUnique,
			locationFindUnique: vi.fn(async () => ({
				id: destinationStoreId,
				type: LocationType.STORE,
				isActive: true,
			})),
			vehicleFindFirst: vi.fn(async () => null),
			vehicleHandoverFindFirst: vi.fn(async () => null),
			vehicleHandoverUpdateMany: vi.fn(async () => ({ count: 0 })),
			vehicleHandoverCreate,
			vehicleUpdateMany,
			vehicleStatusHistoryCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: {
					authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
				},
				payload: {
					vehicleId,
					medium: 'LOGISTIC_SERVICE',
					runnerId,
					logisticServiceVehicleNumber: 'TRK-42',
					destinationLocationId: destinationStoreId,
				},
			});

			expect(response.statusCode).toBe(201);
			expect(response.json()).toMatchObject({
				data: {
					medium: 'RUNNER',
					logisticServiceVehicleNumber: null,
					toType: 'EMPLOYEE',
					toEmployeeId: runnerId,
				},
			});
			expect(employeeFindUnique).toHaveBeenCalledWith({
				where: { id: runnerId },
				select: { id: true, role: true, isActive: true },
			});
			const createData = vehicleHandoverCreate.mock.calls[0]?.[0].data;
			expect(createData).toMatchObject({
				medium: HandoverMedium.RUNNER,
				logisticServiceVehicleNumber: null,
				toType: CustodyType.EMPLOYEE,
				toEmployeeId: runnerId,
			});
			expect(createData?.expiresAt).toBeInstanceOf(Date);
			expect(vehicleUpdateMany).not.toHaveBeenCalled();
			expect(vehicleStatusHistoryCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects missing runner or logistic service vehicle number', async () => {
		const vehicleHandoverCreate = vi.fn();
		const database = createFakeDatabaseService({
			vehicleFindUnique: vi.fn(async () => ({
				id: vehicleId,
				status: VehicleStatus.IN_INVENTORY,
				currentLocationId: originWarehouseId,
				currentCustodianId: null,
			})),
			locationFindUnique: vi.fn(async () => ({
				id: destinationStoreId,
				type: LocationType.STORE,
				isActive: true,
			})),
			vehicleHandoverCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const cases = [
				{
					payload: { vehicleId, destinationLocationId: destinationStoreId },
					message: 'Runner is required when handover medium is RUNNER',
				},
				{
					payload: {
						vehicleId,
						medium: 'LOGISTIC_SERVICE',
						logisticServiceVehicleNumber: '   ',
						destinationLocationId: destinationStoreId,
					},
					message:
						'Logistic service vehicle number is required for logistic service handovers',
				},
			];

			for (const testCase of cases) {
				const response = await app.inject({
					method: 'POST',
					url: '/custody/handovers',
					headers: {
						authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
					},
					payload: testCase.payload,
				});
				expect(response.statusCode).toBe(400);
				expect(response.json()).toMatchObject({ message: testCase.message });
			}
			expect(vehicleHandoverCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects logistics dispatch when vehicle custody changes concurrently', async () => {
		const database = createFakeDatabaseService({
			vehicleFindUnique: vi.fn(async () => ({
				id: vehicleId,
				status: VehicleStatus.IN_INVENTORY,
				currentLocationId: originWarehouseId,
				currentCustodianId: null,
			})),
			locationFindUnique: vi.fn(async () => ({
				id: destinationStoreId,
				type: LocationType.STORE,
				isActive: true,
			})),
			vehicleHandoverUpdateMany: vi.fn(async () => ({ count: 0 })),
			vehicleHandoverCreate: vi.fn(async () => makeHandover()),
			vehicleUpdateMany: vi.fn(async () => ({ count: 0 })),
			vehicleStatusHistoryCreate: vi.fn(async () => ({})),
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers',
				headers: {
					authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
				},
				payload: {
					vehicleId,
					medium: 'LOGISTIC_SERVICE',
					logisticServiceVehicleNumber: 'TRK-42',
					destinationLocationId: destinationStoreId,
				},
			});

			expect(response.statusCode).toBe(409);
			expect(response.json()).toMatchObject({
				message: 'Vehicle custody changed concurrently',
			});
		} finally {
			await app.close();
		}
	});

	it('lets admin and operations manager dispatch from any location', async () => {
		for (const actor of [
			{ id: adminId, role: EmployeeRole.ADMIN },
			{ id: operationsManagerId, role: EmployeeRole.OPERATIONS_MANAGER },
		]) {
			const vehicleHandoverCreate = vi.fn(
				async (args: { data: Record<string, unknown> }) => ({
					...makeHandover(),
					...args.data,
					status: HandoverStatus.PENDING,
					respondedById: null,
					respondedAt: null,
					createdAt: new Date(),
				}),
			);
			const database = createFakeDatabaseService({
				vehicleFindUnique: vi.fn(async () => ({
					id: vehicleId,
					status: VehicleStatus.IN_INVENTORY,
					currentLocationId: originWarehouseId,
					currentCustodianId: null,
				})),
				employeeFindUnique: vi.fn(async () => ({
					id: runnerId,
					role: EmployeeRole.RUNNER,
					isActive: true,
				})),
				locationFindUnique: vi.fn(async () => ({
					id: destinationStoreId,
					type: LocationType.STORE,
					isActive: true,
				})),
				vehicleFindFirst: vi.fn(async () => null),
				vehicleHandoverFindFirst: vi.fn(async () => null),
				vehicleHandoverUpdateMany: vi.fn(async () => ({ count: 0 })),
				vehicleHandoverCreate,
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });

			try {
				const response = await app.inject({
					method: 'POST',
					url: '/custody/handovers',
					headers: { authorization: `Bearer ${token(actor.id, actor.role)}` },
					payload: { vehicleId, runnerId, destinationLocationId: destinationStoreId },
				});

				expect(response.statusCode).toBe(201);
				expect(vehicleHandoverCreate).toHaveBeenCalledTimes(1);
			} finally {
				await app.close();
			}
		}
	});

	it('rejects dispatch by runner, wrong-location staff, and viewer', async () => {
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: originWarehouseId,
			currentCustodianId: null,
		}));
		const vehicleHandoverCreate = vi.fn();
		const database = createFakeDatabaseService({
			vehicleFindUnique,
			vehicleHandoverCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const cases = [
				{
					auth: token(runnerId, EmployeeRole.RUNNER),
					expected: 403,
				},
				{
					auth: token(
						otherWarehouseEmployeeId,
						EmployeeRole.WAREHOUSE_EMPLOYEE,
						'88888888-8888-4888-8888-888888888888',
					),
					expected: 403,
				},
				{
					auth: token('99999999-9999-4999-8999-999999999999', EmployeeRole.VIEWER),
					expected: 403,
				},
			];

			for (const testCase of cases) {
				const response = await app.inject({
					method: 'POST',
					url: '/custody/handovers',
					headers: { authorization: `Bearer ${testCase.auth}` },
					payload: { vehicleId, runnerId, destinationLocationId: destinationStoreId },
				});
				expect(response.statusCode).toBe(testCase.expected);
			}
			expect(vehicleHandoverCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects invalid dispatch targets and states', async () => {
		const scenarios: Array<{
			name: string;
			overrides: {
				vehicle?: Record<string, unknown> | null;
				runner?: Record<string, unknown> | null;
				location?: Record<string, unknown> | null;
				runnerCustody?: Record<string, unknown> | null;
				runnerPending?: Record<string, unknown> | null;
				createError?: unknown;
			};
			expected: number;
			message?: string;
		}> = [
			{
				name: 'missing vehicle',
				overrides: { vehicle: null },
				expected: 404,
				message: 'Vehicle not found',
			},
			{
				name: 'sold vehicle',
				overrides: {
					vehicle: {
						id: vehicleId,
						status: VehicleStatus.SOLD,
						currentLocationId: originWarehouseId,
						currentCustodianId: null,
					},
				},
				expected: 409,
				message: 'Sold vehicles cannot be transferred',
			},
			{
				name: 'vehicle with runner custodian (no location)',
				overrides: {
					vehicle: {
						id: vehicleId,
						status: VehicleStatus.IN_TRANSIT,
						currentLocationId: null,
						currentCustodianId: runnerId,
					},
				},
				expected: 409,
				message: 'Vehicle is not currently held at a location',
			},
			{
				name: 'non-runner recipient',
				overrides: {
					runner: { id: runnerId, role: EmployeeRole.WAREHOUSE_EMPLOYEE, isActive: true },
				},
				expected: 400,
				message: 'Destination runner not found or inactive',
			},
			{
				name: 'inactive runner',
				overrides: {
					runner: { id: runnerId, role: EmployeeRole.RUNNER, isActive: false },
				},
				expected: 400,
				message: 'Destination runner not found or inactive',
			},
			{
				name: 'customer destination',
				overrides: {
					location: {
						id: destinationStoreId,
						type: LocationType.CUSTOMER,
						isActive: true,
					},
				},
				expected: 400,
				message: 'Customer transfers must use the sales workflow',
			},
			{
				name: 'destination equals origin',
				overrides: {
					location: {
						id: originWarehouseId,
						type: LocationType.WAREHOUSE,
						isActive: true,
					},
				},
				expected: 400,
				message: 'Vehicle is already at the destination location',
			},
			{
				name: 'runner already has custody',
				overrides: {
					runnerCustody: {
						id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
						status: VehicleStatus.IN_TRANSIT,
						currentLocationId: null,
						currentCustodianId: runnerId,
					},
				},
				expected: 409,
				message: 'Runner already has a vehicle in custody',
			},
			{
				name: 'runner already has pending handover',
				overrides: {
					runnerPending: { id: handoverId },
				},
				expected: 409,
				message: 'Runner already has a pending handover',
			},
			{
				name: 'duplicate pending handover',
				overrides: {
					createError: { code: 'P2002' },
				},
				expected: 409,
				message: 'A pending handover already exists for this vehicle',
			},
		];

		for (const scenario of scenarios) {
			const database = createFakeDatabaseService({
				vehicleFindUnique: vi.fn(async () =>
					scenario.overrides.vehicle === undefined
						? {
								id: vehicleId,
								status: VehicleStatus.IN_INVENTORY,
								currentLocationId: originWarehouseId,
								currentCustodianId: null,
							}
						: scenario.overrides.vehicle,
				),
				employeeFindUnique: vi.fn(async () =>
					scenario.overrides.runner === undefined
						? { id: runnerId, role: EmployeeRole.RUNNER, isActive: true }
						: scenario.overrides.runner,
				),
				locationFindUnique: vi.fn(async () =>
					scenario.overrides.location === undefined
						? { id: destinationStoreId, type: LocationType.STORE, isActive: true }
						: scenario.overrides.location,
				),
				vehicleFindFirst: vi.fn(async () => scenario.overrides.runnerCustody ?? null),
				vehicleHandoverFindFirst: vi.fn(
					async () => scenario.overrides.runnerPending ?? null,
				),
				vehicleHandoverUpdateMany: vi.fn(async () => ({ count: 0 })),
				vehicleHandoverCreate: vi.fn(async () => {
					if (scenario.overrides.createError !== undefined) {
						throw scenario.overrides.createError;
					}
					return makeHandover();
				}),
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });

			try {
				const response = await app.inject({
					method: 'POST',
					url: '/custody/handovers',
					headers: {
						authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.WAREHOUSE_EMPLOYEE, originWarehouseId)}`,
					},
					payload: { vehicleId, runnerId, destinationLocationId: destinationStoreId },
				});

				expect(response.statusCode, scenario.name).toBe(scenario.expected);
				if (scenario.message !== undefined) {
					expect(response.json(), scenario.name).toMatchObject({
						message: scenario.message,
					});
				}
			} finally {
				await app.close();
			}
		}
	});

	it('lets the runner initiate dropoff after scanning the assigned destination', async () => {
		const vehicleFindFirst = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_TRANSIT,
			currentLocationId: null,
			currentCustodianId: runnerId,
		}));
		const locationFindUnique = vi.fn(async () => ({
			id: destinationStoreId,
			type: LocationType.STORE,
			isActive: true,
		}));
		const vehicleHandoverFindFirst = vi.fn(async () => ({
			targetLocationId: destinationStoreId,
		}));
		const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 1 }));
		const vehicleHandoverCreate = vi.fn<VehicleHandoverCreate>(async (args) => ({
			...makeHandover(),
			...args.data,
			id: handoverId,
			status: HandoverStatus.PENDING,
			respondedById: null,
			respondedAt: null,
			createdAt: new Date(),
		}));

		const database = createFakeDatabaseService({
			vehicleFindFirst,
			locationFindUnique,
			vehicleHandoverFindFirst,
			vehicleHandoverUpdateMany,
			vehicleHandoverCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });
		const before = Date.now();

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers/dropoff',
				headers: { authorization: `Bearer ${token(runnerId, EmployeeRole.RUNNER)}` },
				payload: { locationId: destinationStoreId },
			});
			const after = Date.now();

			expect(response.statusCode).toBe(201);
			expect(response.json()).toMatchObject({
				success: true,
				data: {
					vehicleId,
					status: 'PENDING',
					fromType: 'EMPLOYEE',
					fromEmployeeId: runnerId,
					toType: 'LOCATION',
					toLocationId: destinationStoreId,
					targetLocationId: destinationStoreId,
					initiatedById: runnerId,
				},
			});
			expect(vehicleHandoverFindFirst).toHaveBeenCalledWith({
				where: {
					vehicleId,
					fromType: 'LOCATION',
					toType: 'EMPLOYEE',
					toEmployeeId: runnerId,
					status: HandoverStatus.ACCEPTED,
				},
				orderBy: { respondedAt: 'desc' },
				select: { targetLocationId: true },
			});
			const createArgs = vehicleHandoverCreate.mock.calls[0]?.[0];
			expect(createArgs?.data).toMatchObject({
				medium: HandoverMedium.RUNNER,
				logisticServiceVehicleNumber: null,
				fromType: CustodyType.EMPLOYEE,
				fromLocationId: null,
				fromEmployeeId: runnerId,
				toType: CustodyType.LOCATION,
				toLocationId: destinationStoreId,
				toEmployeeId: null,
				targetLocationId: destinationStoreId,
				initiatedById: runnerId,
			});
			const expiry = createArgs?.data.expiresAt as Date;
			expect(expiry.getTime()).toBeGreaterThanOrEqual(before + HANDOVER_TTL_MS);
			expect(expiry.getTime()).toBeLessThanOrEqual(after + HANDOVER_TTL_MS);
		} finally {
			await app.close();
		}
	});

	it('rejects dropoff by non-runner, wrong location, missing custody, or no destination', async () => {
		const baseOptions = {
			vehicleFindFirst: vi.fn(async () => ({
				id: vehicleId,
				status: VehicleStatus.IN_TRANSIT,
				currentLocationId: null,
				currentCustodianId: runnerId,
			})),
			locationFindUnique: vi.fn(async () => ({
				id: destinationStoreId,
				type: LocationType.STORE,
				isActive: true,
			})),
			vehicleHandoverFindFirst: vi.fn(async () => ({
				targetLocationId: destinationStoreId,
			})),
			vehicleHandoverUpdateMany: vi.fn(async () => ({ count: 0 })),
			vehicleHandoverCreate: vi.fn(async () => makeHandover()),
		};

		{
			const database = createFakeDatabaseService(baseOptions as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });
			try {
				const adminResponse = await app.inject({
					method: 'POST',
					url: '/custody/handovers/dropoff',
					headers: { authorization: `Bearer ${token(adminId, EmployeeRole.ADMIN)}` },
					payload: { locationId: destinationStoreId },
				});
				expect(adminResponse.statusCode).toBe(403);
				expect(baseOptions.vehicleHandoverCreate).not.toHaveBeenCalled();
			} finally {
				await app.close();
			}
		}

		{
			const database = createFakeDatabaseService({
				...baseOptions,
				vehicleHandoverFindFirst: vi.fn(async () => ({
					targetLocationId: destinationWorkshopId,
				})),
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });
			try {
				const wrongLocation = await app.inject({
					method: 'POST',
					url: '/custody/handovers/dropoff',
					headers: { authorization: `Bearer ${token(runnerId, EmployeeRole.RUNNER)}` },
					payload: { locationId: destinationStoreId },
				});
				expect(wrongLocation.statusCode).toBe(400);
				expect(wrongLocation.json()).toMatchObject({
					message: 'Scanned location does not match the assigned destination',
				});
			} finally {
				await app.close();
			}
		}

		{
			const database = createFakeDatabaseService({
				...baseOptions,
				vehicleFindFirst: vi.fn(async () => null),
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });
			try {
				const noCustody = await app.inject({
					method: 'POST',
					url: '/custody/handovers/dropoff',
					headers: { authorization: `Bearer ${token(runnerId, EmployeeRole.RUNNER)}` },
					payload: { locationId: destinationStoreId },
				});
				expect(noCustody.statusCode).toBe(409);
				expect(noCustody.json()).toMatchObject({
					message: 'No vehicle is currently in your custody',
				});
			} finally {
				await app.close();
			}
		}

		{
			const database = createFakeDatabaseService({
				...baseOptions,
				vehicleHandoverFindFirst: vi.fn(async () => null),
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });
			try {
				const noDestination = await app.inject({
					method: 'POST',
					url: '/custody/handovers/dropoff',
					headers: { authorization: `Bearer ${token(runnerId, EmployeeRole.RUNNER)}` },
					payload: { locationId: destinationStoreId },
				});
				expect(noDestination.statusCode).toBe(409);
				expect(noDestination.json()).toMatchObject({
					message: 'No assigned delivery destination found for this vehicle',
				});
			} finally {
				await app.close();
			}
		}
	});

	it('accepts runner pickup atomically with movement and status history', async () => {
		const pending = makeHandover();
		const vehicleFindUnique = vi.fn(async () => ({
			id: vehicleId,
			status: VehicleStatus.IN_INVENTORY,
			currentLocationId: originWarehouseId,
			currentCustodianId: null,
		}));
		const vehicleHandoverFindFirst = vi.fn(async () => pending);
		const vehicleFindFirst = vi.fn(async () => null);
		const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 1 }));
		const vehicleUpdateMany = vi.fn<VehicleUpdateMany>(async () => ({ count: 1 }));
		const vehicleMovementCreate = vi.fn(async () => ({}));
		const vehicleStatusHistoryCreate = vi.fn(async () => ({}));
		const redis = createFakeRedisService();
		const cachedListKey = 'vehicles:list:v1:cached-test';
		redis.store.set(cachedListKey, '{}');
		redis.store.set('unrelated:key', 'keep');

		const database = createFakeDatabaseService({
			vehicleFindUnique,
			vehicleHandoverFindFirst,
			vehicleFindFirst,
			vehicleHandoverUpdateMany,
			vehicleUpdateMany,
			vehicleMovementCreate,
			vehicleStatusHistoryCreate,
		} as never);
		const app = await buildApp({ database, redis });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers/accept',
				headers: { authorization: `Bearer ${token(runnerId, EmployeeRole.RUNNER)}` },
				payload: { vehicleId },
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toMatchObject({
				success: true,
				data: {
					id: handoverId,
					vehicleId,
					status: 'ACCEPTED',
					respondedById: runnerId,
				},
			});
			expect(vehicleHandoverUpdateMany).toHaveBeenCalledWith({
				where: {
					id: handoverId,
					status: HandoverStatus.PENDING,
					OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
				},
				data: {
					status: HandoverStatus.ACCEPTED,
					respondedById: runnerId,
					respondedAt: expect.any(Date),
				},
			});
			expect(vehicleUpdateMany).toHaveBeenCalledWith({
				where: {
					id: vehicleId,
					status: { not: VehicleStatus.SOLD },
					currentLocationId: originWarehouseId,
					currentCustodianId: null,
				},
				data: {
					currentLocationId: null,
					currentCustodianId: runnerId,
					status: VehicleStatus.IN_TRANSIT,
				},
			});
			expect(vehicleMovementCreate).toHaveBeenCalledWith({
				data: expect.objectContaining({
					vehicleId,
					handoverId,
					medium: HandoverMedium.RUNNER,
					logisticServiceVehicleNumber: null,
					fromType: CustodyType.LOCATION,
					fromLocationId: originWarehouseId,
					fromEmployeeId: null,
					toType: CustodyType.EMPLOYEE,
					toLocationId: null,
					toEmployeeId: runnerId,
					initiatedById: adminId,
					acceptedById: runnerId,
					remarks: 'needs delivery',
					movedAt: expect.any(Date),
				}),
			});
			expect(vehicleStatusHistoryCreate).toHaveBeenCalledWith({
				data: expect.objectContaining({
					vehicleId,
					handoverId,
					fromStatus: VehicleStatus.IN_INVENTORY,
					toStatus: VehicleStatus.IN_TRANSIT,
					changedById: runnerId,
					changedAt: expect.any(Date),
				}),
			});
			expect(redis.deletedKeys).toContain(cachedListKey);
			expect(redis.store.has('unrelated:key')).toBe(true);
		} finally {
			await app.close();
		}
	});

	it('accepts a logistic service delivery by target staff without expiry', async () => {
		const pending = makeHandover({
			medium: HandoverMedium.LOGISTIC_SERVICE,
			logisticServiceVehicleNumber: 'TRK-42',
			fromType: CustodyType.LOCATION,
			fromLocationId: originWarehouseId,
			fromEmployeeId: null,
			toType: CustodyType.LOCATION,
			toLocationId: destinationStoreId,
			toEmployeeId: null,
			targetLocationId: destinationStoreId,
			initiatedById: warehouseEmployeeId,
			remarks: null,
			expiresAt: null,
		});
		const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 1 }));
		const vehicleUpdateMany = vi.fn<VehicleUpdateMany>(async () => ({ count: 1 }));
		const vehicleMovementCreate = vi.fn(async () => ({}));
		const vehicleStatusHistoryCreate = vi.fn(async () => ({}));
		const database = createFakeDatabaseService({
			vehicleFindUnique: vi.fn(async () => ({
				id: vehicleId,
				status: VehicleStatus.IN_TRANSIT,
				currentLocationId: originWarehouseId,
				currentCustodianId: null,
			})),
			vehicleHandoverFindFirst: vi.fn(async () => pending),
			locationFindUnique: vi.fn(async () => ({
				id: destinationStoreId,
				type: LocationType.STORE,
				isActive: true,
			})),
			vehicleHandoverUpdateMany,
			vehicleUpdateMany,
			vehicleMovementCreate,
			vehicleStatusHistoryCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers/accept',
				headers: {
					authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.SHOWROOM_EMPLOYEE, destinationStoreId)}`,
				},
				payload: { vehicleId },
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toMatchObject({
				success: true,
				data: {
					id: handoverId,
					vehicleId,
					medium: 'LOGISTIC_SERVICE',
					logisticServiceVehicleNumber: 'TRK-42',
					status: 'ACCEPTED',
					toType: 'LOCATION',
					toLocationId: destinationStoreId,
					respondedById: warehouseEmployeeId,
					expiresAt: null,
				},
			});
			expect(vehicleHandoverUpdateMany).toHaveBeenCalledWith({
				where: {
					id: handoverId,
					status: HandoverStatus.PENDING,
					OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
				},
				data: {
					status: HandoverStatus.ACCEPTED,
					respondedById: warehouseEmployeeId,
					respondedAt: expect.any(Date),
				},
			});
			expect(vehicleUpdateMany).toHaveBeenCalledWith({
				where: {
					id: vehicleId,
					status: { not: VehicleStatus.SOLD },
					currentLocationId: originWarehouseId,
					currentCustodianId: null,
				},
				data: {
					currentLocationId: destinationStoreId,
					currentCustodianId: null,
					status: VehicleStatus.IN_INVENTORY,
				},
			});
			expect(vehicleMovementCreate).toHaveBeenCalledWith({
				data: expect.objectContaining({
					vehicleId,
					handoverId,
					medium: HandoverMedium.LOGISTIC_SERVICE,
					logisticServiceVehicleNumber: 'TRK-42',
					fromType: CustodyType.LOCATION,
					fromLocationId: originWarehouseId,
					fromEmployeeId: null,
					toType: CustodyType.LOCATION,
					toLocationId: destinationStoreId,
					toEmployeeId: null,
					initiatedById: warehouseEmployeeId,
					acceptedById: warehouseEmployeeId,
					remarks: null,
				}),
			});
			expect(vehicleStatusHistoryCreate).toHaveBeenCalledWith({
				data: expect.objectContaining({
					vehicleId,
					handoverId,
					fromStatus: VehicleStatus.IN_TRANSIT,
					toStatus: VehicleStatus.IN_INVENTORY,
					changedById: warehouseEmployeeId,
				}),
			});
		} finally {
			await app.close();
		}
	});

	it('rejects logistics acceptance when the vehicle is no longer in transit', async () => {
		const pending = makeHandover({
			medium: HandoverMedium.LOGISTIC_SERVICE,
			logisticServiceVehicleNumber: 'TRK-42',
			fromType: CustodyType.LOCATION,
			fromLocationId: originWarehouseId,
			fromEmployeeId: null,
			toType: CustodyType.LOCATION,
			toLocationId: destinationStoreId,
			toEmployeeId: null,
			targetLocationId: destinationStoreId,
			initiatedById: warehouseEmployeeId,
			expiresAt: null,
		});
		const vehicleUpdateMany = vi.fn(async () => ({ count: 1 }));
		const database = createFakeDatabaseService({
			vehicleFindUnique: vi.fn(async () => ({
				id: vehicleId,
				status: VehicleStatus.IN_INVENTORY,
				currentLocationId: originWarehouseId,
				currentCustodianId: null,
			})),
			vehicleHandoverFindFirst: vi.fn(async () => pending),
			locationFindUnique: vi.fn(async () => ({
				id: destinationStoreId,
				type: LocationType.STORE,
				isActive: true,
			})),
			vehicleHandoverUpdateMany: vi.fn(async () => ({ count: 1 })),
			vehicleUpdateMany,
			vehicleMovementCreate: vi.fn(async () => ({})),
			vehicleStatusHistoryCreate: vi.fn(async () => ({})),
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers/accept',
				headers: {
					authorization: `Bearer ${token(warehouseEmployeeId, EmployeeRole.SHOWROOM_EMPLOYEE, destinationStoreId)}`,
				},
				payload: { vehicleId },
			});

			expect(response.statusCode).toBe(409);
			expect(response.json()).toMatchObject({
				message: 'Vehicle custody changed since this handover was initiated',
			});
			expect(vehicleUpdateMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('accepts location dropoff by target staff and by operations manager', async () => {
		const acceptedByLocationStaff = async (
			actor: { id: string; role: EmployeeRole; locationId: string | null },
			locationType: LocationType = LocationType.STORE,
		) => {
			const pending = makeHandover({
				fromType: CustodyType.EMPLOYEE,
				fromLocationId: null,
				fromEmployeeId: runnerId,
				toType: CustodyType.LOCATION,
				toLocationId: destinationStoreId,
				toEmployeeId: null,
				targetLocationId: destinationStoreId,
				initiatedById: runnerId,
				remarks: null,
			});
			const vehicleUpdateMany = vi.fn<VehicleUpdateMany>(async () => ({ count: 1 }));
			const vehicleMovementCreate = vi.fn(async () => ({}));
			const vehicleStatusHistoryCreate = vi.fn(async () => ({}));
			const database = createFakeDatabaseService({
				vehicleFindUnique: vi.fn(async () => ({
					id: vehicleId,
					status: VehicleStatus.IN_TRANSIT,
					currentLocationId: null,
					currentCustodianId: runnerId,
				})),
				vehicleHandoverFindFirst: vi.fn(async () => pending),
				locationFindUnique: vi.fn(async () => ({
					id: destinationStoreId,
					type: locationType,
					isActive: true,
				})),
				vehicleHandoverUpdateMany: vi.fn(async () => ({ count: 1 })),
				vehicleUpdateMany,
				vehicleMovementCreate,
				vehicleStatusHistoryCreate,
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });

			try {
				const response = await app.inject({
					method: 'POST',
					url: '/custody/handovers/accept',
					headers: {
						authorization: `Bearer ${token(actor.id, actor.role, actor.locationId)}`,
					},
					payload: { vehicleId },
				});
				return {
					response,
					vehicleUpdateMany,
					vehicleMovementCreate,
					vehicleStatusHistoryCreate,
				};
			} finally {
				await app.close();
			}
		};

		const staffResult = await acceptedByLocationStaff({
			id: warehouseEmployeeId,
			role: EmployeeRole.SHOWROOM_EMPLOYEE,
			locationId: destinationStoreId,
		});
		expect(staffResult.response.statusCode).toBe(200);
		expect(staffResult.response.json()).toMatchObject({
			data: { status: 'ACCEPTED', toType: 'LOCATION', toLocationId: destinationStoreId },
		});
		expect(staffResult.vehicleUpdateMany).toHaveBeenCalledWith({
			where: {
				id: vehicleId,
				status: { not: VehicleStatus.SOLD },
				currentLocationId: null,
				currentCustodianId: runnerId,
			},
			data: {
				currentLocationId: destinationStoreId,
				currentCustodianId: null,
				status: VehicleStatus.IN_INVENTORY,
			},
		});
		expect(staffResult.vehicleMovementCreate).toHaveBeenCalledWith({
			data: expect.objectContaining({
				fromType: CustodyType.EMPLOYEE,
				fromEmployeeId: runnerId,
				toType: CustodyType.LOCATION,
				toLocationId: destinationStoreId,
				toEmployeeId: null,
				acceptedById: warehouseEmployeeId,
			}),
		});
		expect(staffResult.vehicleStatusHistoryCreate).toHaveBeenCalledWith({
			data: expect.objectContaining({
				fromStatus: VehicleStatus.IN_TRANSIT,
				toStatus: VehicleStatus.IN_INVENTORY,
				changedById: warehouseEmployeeId,
			}),
		});

		const managerResult = await acceptedByLocationStaff({
			id: operationsManagerId,
			role: EmployeeRole.OPERATIONS_MANAGER,
			locationId: null,
		});
		expect(managerResult.response.statusCode).toBe(200);

		const workshopResult = await acceptedByLocationStaff(
			{
				id: warehouseEmployeeId,
				role: EmployeeRole.WORKSHOP_EMPLOYEE,
				locationId: destinationStoreId,
			},
			LocationType.WORKSHOP,
		);
		expect(workshopResult.response.statusCode).toBe(200);
		expect(workshopResult.vehicleUpdateMany).toHaveBeenCalledWith(
			expect.objectContaining({
				data: expect.objectContaining({ status: VehicleStatus.UNDER_REPAIR }),
			}),
		);
	});

	it('rejects unauthorized acceptance by wrong runner, admin acting as runner, or wrong location', async () => {
		const pickupPending = makeHandover();
		const dropoffPending = makeHandover({
			fromType: CustodyType.EMPLOYEE,
			fromLocationId: null,
			fromEmployeeId: runnerId,
			toType: CustodyType.LOCATION,
			toLocationId: destinationStoreId,
			toEmployeeId: null,
			targetLocationId: destinationStoreId,
			initiatedById: runnerId,
		});
		const logisticsPending = makeHandover({
			medium: HandoverMedium.LOGISTIC_SERVICE,
			logisticServiceVehicleNumber: 'TRK-42',
			fromType: CustodyType.LOCATION,
			fromLocationId: originWarehouseId,
			fromEmployeeId: null,
			toType: CustodyType.LOCATION,
			toLocationId: destinationStoreId,
			toEmployeeId: null,
			targetLocationId: destinationStoreId,
			initiatedById: warehouseEmployeeId,
			expiresAt: null,
		});
		const scenarios: Array<{
			name: string;
			pending: HandoverRecord;
			auth: string;
			expected: number;
		}> = [
			{
				name: 'other runner picks up',
				pending: pickupPending,
				auth: token(otherRunnerId, EmployeeRole.RUNNER),
				expected: 403,
			},
			{
				name: 'admin acts as runner',
				pending: pickupPending,
				auth: token(adminId, EmployeeRole.ADMIN),
				expected: 403,
			},
			{
				name: 'runner accepts location handover',
				pending: dropoffPending,
				auth: token(runnerId, EmployeeRole.RUNNER),
				expected: 403,
			},
			{
				name: 'runner cannot accept logistic service handover',
				pending: logisticsPending,
				auth: token(runnerId, EmployeeRole.RUNNER),
				expected: 403,
			},
			{
				name: 'other location staff accepts',
				pending: dropoffPending,
				auth: token(
					otherWarehouseEmployeeId,
					EmployeeRole.WAREHOUSE_EMPLOYEE,
					originWarehouseId,
				),
				expected: 403,
			},
			{
				name: 'viewer cannot accept',
				pending: pickupPending,
				auth: token('99999999-9999-4999-8999-999999999999', EmployeeRole.VIEWER),
				expected: 403,
			},
		];

		for (const scenario of scenarios) {
			const vehicleUpdateMany = vi.fn(async () => ({ count: 1 }));
			const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 1 }));
			const database = createFakeDatabaseService({
				vehicleFindUnique: vi.fn(async () => ({
					id: vehicleId,
					status:
						scenario.pending.fromType === CustodyType.LOCATION
							? VehicleStatus.IN_INVENTORY
							: VehicleStatus.IN_TRANSIT,
					currentLocationId:
						scenario.pending.fromType === CustodyType.LOCATION
							? originWarehouseId
							: null,
					currentCustodianId:
						scenario.pending.fromType === CustodyType.EMPLOYEE ? runnerId : null,
				})),
				vehicleHandoverFindFirst: vi.fn(async () => scenario.pending),
				locationFindUnique: vi.fn(async () => ({
					id: destinationStoreId,
					type: LocationType.STORE,
					isActive: true,
				})),
				vehicleHandoverUpdateMany,
				vehicleUpdateMany,
				vehicleMovementCreate: vi.fn(),
				vehicleStatusHistoryCreate: vi.fn(),
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });

			try {
				const response = await app.inject({
					method: 'POST',
					url: '/custody/handovers/accept',
					headers: { authorization: `Bearer ${scenario.auth}` },
					payload: { vehicleId },
				});
				expect(response.statusCode, scenario.name).toBe(scenario.expected);
				expect(vehicleHandoverUpdateMany, scenario.name).not.toHaveBeenCalled();
				expect(vehicleUpdateMany, scenario.name).not.toHaveBeenCalled();
			} finally {
				await app.close();
			}
		}
	});

	it('marks an expired pending handover EXPIRED and returns 410 without moving custody', async () => {
		const expiredPending = makeHandover({
			expiresAt: new Date(Date.now() - 1000),
		});
		const vehicleHandoverUpdateMany = vi.fn(async () => ({ count: 1 }));
		const vehicleUpdateMany = vi.fn(async () => ({ count: 1 }));
		const vehicleMovementCreate = vi.fn(async () => ({}));
		const database = createFakeDatabaseService({
			vehicleFindUnique: vi.fn(async () => ({
				id: vehicleId,
				status: VehicleStatus.IN_INVENTORY,
				currentLocationId: originWarehouseId,
				currentCustodianId: null,
			})),
			vehicleHandoverFindFirst: vi.fn(async () => expiredPending),
			vehicleHandoverUpdateMany,
			vehicleUpdateMany,
			vehicleMovementCreate,
		} as never);
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'POST',
				url: '/custody/handovers/accept',
				headers: { authorization: `Bearer ${token(runnerId, EmployeeRole.RUNNER)}` },
				payload: { vehicleId },
			});

			expect(response.statusCode).toBe(410);
			expect(response.json()).toMatchObject({
				message: 'Handover request has expired. Ask the initiator to start again',
			});
			expect(vehicleHandoverUpdateMany).toHaveBeenCalledWith({
				where: {
					id: handoverId,
					status: HandoverStatus.PENDING,
					expiresAt: { lte: expect.any(Date) },
				},
				data: { status: HandoverStatus.EXPIRED },
			});
			expect(vehicleUpdateMany).not.toHaveBeenCalled();
			expect(vehicleMovementCreate).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('rejects missing pending handover, sold vehicle, runner holding another vehicle, and concurrent conflicts', async () => {
		const pending = makeHandover();
		const scenarios = [
			{
				name: 'no pending handover',
				overrides: { pending: null },
				expected: 409,
				message: 'No pending handover exists for this vehicle',
				auth: token(runnerId, EmployeeRole.RUNNER),
			},
			{
				name: 'sold vehicle',
				overrides: {
					vehicle: {
						id: vehicleId,
						status: VehicleStatus.SOLD,
						currentLocationId: originWarehouseId,
						currentCustodianId: null,
					},
				},
				expected: 409,
				message: 'Sold vehicles cannot be transferred',
				auth: token(runnerId, EmployeeRole.RUNNER),
			},
			{
				name: 'runner holds another vehicle',
				overrides: {
					heldVehicle: {
						id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
						status: VehicleStatus.IN_TRANSIT,
						currentLocationId: null,
						currentCustodianId: runnerId,
					},
				},
				expected: 409,
				message: 'Runner already has a vehicle in custody',
				auth: token(runnerId, EmployeeRole.RUNNER),
			},
			{
				name: 'concurrent claim loses',
				overrides: { claimCount: 0 },
				expected: 409,
				message: 'Handover is no longer pending',
				auth: token(runnerId, EmployeeRole.RUNNER),
			},
			{
				name: 'vehicle custody changed concurrently',
				overrides: { vehicleUpdateCount: 0 },
				expected: 409,
				message: 'Vehicle custody changed concurrently',
				auth: token(runnerId, EmployeeRole.RUNNER),
			},
			{
				name: 'runner custody unique race',
				overrides: { vehicleUpdateError: { code: 'P2002' } },
				expected: 409,
				message: 'Runner already has a vehicle in custody',
				auth: token(runnerId, EmployeeRole.RUNNER),
			},
			{
				name: 'source changed',
				overrides: {
					vehicle: {
						id: vehicleId,
						status: VehicleStatus.IN_INVENTORY,
						currentLocationId: destinationWorkshopId,
						currentCustodianId: null,
					},
				},
				expected: 409,
				message: 'Vehicle custody changed since this handover was initiated',
				auth: token(runnerId, EmployeeRole.RUNNER),
			},
		];

		for (const scenario of scenarios) {
			const database = createFakeDatabaseService({
				vehicleFindUnique: vi.fn(
					async () =>
						scenario.overrides.vehicle ?? {
							id: vehicleId,
							status: VehicleStatus.IN_INVENTORY,
							currentLocationId: originWarehouseId,
							currentCustodianId: null,
						},
				),
				vehicleHandoverFindFirst: vi.fn(async () =>
					scenario.overrides.pending === undefined ? pending : scenario.overrides.pending,
				),
				vehicleFindFirst: vi.fn(async () => scenario.overrides.heldVehicle ?? null),
				vehicleHandoverUpdateMany: vi.fn(async () => ({
					count: scenario.overrides.claimCount ?? 1,
				})),
				vehicleUpdateMany: vi.fn(async () => {
					if (scenario.overrides.vehicleUpdateError !== undefined) {
						throw scenario.overrides.vehicleUpdateError;
					}
					return { count: scenario.overrides.vehicleUpdateCount ?? 1 };
				}),
				vehicleMovementCreate: vi.fn(async () => ({})),
				vehicleStatusHistoryCreate: vi.fn(async () => ({})),
			} as never);
			const app = await buildApp({ database, redis: createFakeRedisService() });

			try {
				const response = await app.inject({
					method: 'POST',
					url: '/custody/handovers/accept',
					headers: { authorization: `Bearer ${scenario.auth}` },
					payload: { vehicleId },
				});
				expect(response.statusCode, scenario.name).toBe(scenario.expected);
				expect(response.json(), scenario.name).toMatchObject({ message: scenario.message });
			} finally {
				await app.close();
			}
		}
	});

	it('lists only pending pickups assigned to the runner with enriched details', async () => {
		const pending = makePendingHandoverRow();
		const vehicleHandoverFindMany = vi.fn<VehicleHandoverFindMany>(async () => [pending]);
		const database = createFakeDatabaseService({ vehicleHandoverFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/custody/handovers/pending',
				headers: { authorization: `Bearer ${token(runnerId, EmployeeRole.RUNNER)}` },
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toEqual({
				handovers: [
					{
						id: handoverId,
						vehicleId,
						medium: HandoverMedium.RUNNER,
						logisticServiceVehicleNumber: null,
						status: HandoverStatus.PENDING,
						fromType: CustodyType.LOCATION,
						fromLocationId: originWarehouseId,
						fromEmployeeId: null,
						toType: CustodyType.EMPLOYEE,
						toLocationId: null,
						toEmployeeId: runnerId,
						targetLocationId: destinationStoreId,
						initiatedById: adminId,
						respondedById: null,
						remarks: 'needs delivery',
						expiresAt: pending.expiresAt?.toISOString() ?? null,
						createdAt: pending.createdAt.toISOString(),
						respondedAt: null,
						vehicle: {
							id: vehicleId,
							vehicleCode: 'VEH-001',
							brand: 'Maruti',
							model: 'Swift',
							variant: 'VXi',
							color: 'White',
							registrationNumber: 'DL01TEST',
							status: VehicleStatus.IN_INVENTORY,
						},
						fromLocation: {
							id: originWarehouseId,
							code: 'WH-GGN',
							name: 'Warehouse Gurugram',
							type: LocationType.WAREHOUSE,
						},
						toLocation: null,
						targetLocation: {
							id: destinationStoreId,
							code: 'ST-GGN',
							name: 'Store Gurugram',
							type: LocationType.STORE,
						},
						toEmployee: {
							id: runnerId,
							employeeCode: 'RN-001',
							name: 'Runner One',
						},
						initiatedBy: {
							id: adminId,
							employeeCode: 'ADM-001',
							name: 'Admin User',
						},
					},
				],
				total: 1,
			});
			expect(vehicleHandoverFindMany).toHaveBeenCalledWith({
				where: {
					status: HandoverStatus.PENDING,
					OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
					toType: CustodyType.EMPLOYEE,
					toEmployeeId: runnerId,
				},
				orderBy: { createdAt: 'desc' },
				select: expect.objectContaining({
					id: true,
					vehicleId: true,
					vehicle: { select: expect.objectContaining({ id: true, vehicleCode: true }) },
					fromLocation: { select: expect.objectContaining({ id: true, name: true }) },
					initiatedBy: { select: expect.objectContaining({ id: true, name: true }) },
				}),
			});
		} finally {
			await app.close();
		}
	});

	it('lists only pending arrivals for the location employee with logistics and dropoff details', async () => {
		const handoverLocation = {
			id: originWarehouseId,
			code: 'WH-GGN',
			name: 'Warehouse Gurugram',
			type: LocationType.WAREHOUSE,
		};
		const logisticsPending = makePendingHandoverRow({
			id: '88888888-8888-4888-8888-888888888888',
			medium: HandoverMedium.LOGISTIC_SERVICE,
			logisticServiceVehicleNumber: 'TRK-42',
			fromType: CustodyType.LOCATION,
			fromLocationId: destinationStoreId,
			fromEmployeeId: null,
			toType: CustodyType.LOCATION,
			toLocationId: originWarehouseId,
			toEmployeeId: null,
			targetLocationId: originWarehouseId,
			initiatedById: warehouseEmployeeId,
			remarks: null,
			expiresAt: null,
			fromLocation: {
				id: destinationStoreId,
				code: 'ST-GGN',
				name: 'Store Gurugram',
				type: LocationType.STORE,
			},
			toLocation: handoverLocation,
			targetLocation: handoverLocation,
			toEmployee: null,
			initiatedBy: {
				id: warehouseEmployeeId,
				employeeCode: 'WH-001',
				name: 'Warehouse One',
			},
		});
		const dropoffPending = makePendingHandoverRow({
			id: '99999999-9999-4999-8999-999999999999',
			fromType: CustodyType.EMPLOYEE,
			fromLocationId: null,
			fromEmployeeId: runnerId,
			toType: CustodyType.LOCATION,
			toLocationId: originWarehouseId,
			toEmployeeId: null,
			targetLocationId: originWarehouseId,
			initiatedById: runnerId,
			remarks: null,
			fromLocation: null,
			toLocation: handoverLocation,
			targetLocation: handoverLocation,
			toEmployee: null,
			initiatedBy: { id: runnerId, employeeCode: 'RN-001', name: 'Runner One' },
		});
		const vehicleHandoverFindMany = vi
			.fn<VehicleHandoverFindMany>()
			.mockResolvedValue([logisticsPending, dropoffPending]);
		const database = createFakeDatabaseService({ vehicleHandoverFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const response = await app.inject({
				method: 'GET',
				url: '/custody/handovers/pending',
				headers: {
					authorization: `Bearer ${token(
						warehouseEmployeeId,
						EmployeeRole.WAREHOUSE_EMPLOYEE,
						originWarehouseId,
					)}`,
				},
			});

			expect(response.statusCode).toBe(200);
			expect(response.json()).toMatchObject({
				total: 2,
				handovers: [
					{
						id: logisticsPending.id,
						medium: HandoverMedium.LOGISTIC_SERVICE,
						logisticServiceVehicleNumber: 'TRK-42',
						expiresAt: null,
						toLocation: handoverLocation,
						toEmployee: null,
					},
					{
						id: dropoffPending.id,
						medium: HandoverMedium.RUNNER,
						fromType: CustodyType.EMPLOYEE,
						fromEmployeeId: runnerId,
						fromLocation: null,
						toLocation: handoverLocation,
						toEmployee: null,
					},
				],
			});
			expect(vehicleHandoverFindMany).toHaveBeenCalledWith(
				expect.objectContaining({
					where: {
						status: HandoverStatus.PENDING,
						OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
						toType: CustodyType.LOCATION,
						toLocationId: originWarehouseId,
					},
				}),
			);
		} finally {
			await app.close();
		}
	});

	it('lets admin and operations manager see all live pending handovers', async () => {
		const runnerPending = makePendingHandoverRow();
		const logisticsPending = makePendingHandoverRow({
			id: '88888888-8888-4888-8888-888888888888',
			medium: HandoverMedium.LOGISTIC_SERVICE,
			logisticServiceVehicleNumber: 'TRK-42',
			fromType: CustodyType.LOCATION,
			fromLocationId: originWarehouseId,
			toType: CustodyType.LOCATION,
			toLocationId: destinationStoreId,
			toEmployeeId: null,
			targetLocationId: destinationStoreId,
			remarks: null,
			expiresAt: null,
			fromLocation: {
				id: originWarehouseId,
				code: 'WH-GGN',
				name: 'Warehouse Gurugram',
				type: LocationType.WAREHOUSE,
			},
			toLocation: {
				id: destinationStoreId,
				code: 'ST-GGN',
				name: 'Store Gurugram',
				type: LocationType.STORE,
			},
			toEmployee: null,
		});
		const vehicleHandoverFindMany = vi
			.fn<VehicleHandoverFindMany>()
			.mockResolvedValue([runnerPending, logisticsPending]);
		const database = createFakeDatabaseService({ vehicleHandoverFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const tokens = [
				token(adminId, EmployeeRole.ADMIN),
				token(operationsManagerId, EmployeeRole.OPERATIONS_MANAGER),
			];
			const responses = await Promise.all(
				tokens.map((authToken) =>
					app.inject({
						method: 'GET',
						url: '/custody/handovers/pending',
						headers: { authorization: `Bearer ${authToken}` },
					}),
				),
			);
			for (const response of responses) {
				expect(response.statusCode).toBe(200);
				expect(response.json()).toMatchObject({
					total: 2,
					handovers: [
						{ id: runnerPending.id, toEmployeeId: runnerId },
						{ id: logisticsPending.id, toLocationId: destinationStoreId },
					],
				});
			}

			expect(vehicleHandoverFindMany).toHaveBeenCalledTimes(2);
			for (const [query] of vehicleHandoverFindMany.mock.calls) {
				expect(query.where).toEqual({
					status: HandoverStatus.PENDING,
					OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }],
				});
			}
		} finally {
			await app.close();
		}
	});

	it('rejects unauthenticated, viewer, and location staff without a location', async () => {
		const vehicleHandoverFindMany = vi.fn<VehicleHandoverFindMany>(async () => []);
		const database = createFakeDatabaseService({ vehicleHandoverFindMany });
		const app = await buildApp({ database, redis: createFakeRedisService() });

		try {
			const unauthenticated = await app.inject({
				method: 'GET',
				url: '/custody/handovers/pending',
			});
			expect(unauthenticated.statusCode).toBe(401);

			const viewer = await app.inject({
				method: 'GET',
				url: '/custody/handovers/pending',
				headers: {
					authorization: `Bearer ${token(
						warehouseEmployeeId,
						EmployeeRole.VIEWER,
						originWarehouseId,
					)}`,
				},
			});
			expect(viewer.statusCode).toBe(403);

			const withoutLocation = await app.inject({
				method: 'GET',
				url: '/custody/handovers/pending',
				headers: {
					authorization: `Bearer ${token(
						warehouseEmployeeId,
						EmployeeRole.WAREHOUSE_EMPLOYEE,
						null,
					)}`,
				},
			});
			expect(withoutLocation.statusCode).toBe(403);
			expect(withoutLocation.json()).toMatchObject({
				message: 'No location assigned to employee',
			});
			expect(vehicleHandoverFindMany).not.toHaveBeenCalled();
		} finally {
			await app.close();
		}
	});

	it('maps destination location types to vehicle status', () => {
		expect(deriveVehicleStatusForLocationType(LocationType.PROCUREMENT_POINT)).toBe(
			VehicleStatus.PROCURED,
		);
		expect(deriveVehicleStatusForLocationType(LocationType.YARD)).toBe(
			VehicleStatus.IN_INVENTORY,
		);
		expect(deriveVehicleStatusForLocationType(LocationType.WAREHOUSE)).toBe(
			VehicleStatus.IN_INVENTORY,
		);
		expect(deriveVehicleStatusForLocationType(LocationType.WORKSHOP)).toBe(
			VehicleStatus.UNDER_REPAIR,
		);
		expect(deriveVehicleStatusForLocationType(LocationType.STORE)).toBe(
			VehicleStatus.IN_INVENTORY,
		);
		expect(() => deriveVehicleStatusForLocationType(LocationType.CUSTOMER)).toThrow(
			'Customer transfers must use the sales workflow',
		);
	});
});
