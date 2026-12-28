import type { EmployeeRole } from '@vcm/database/client';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import type { DatabaseService } from '#/lib/db/database.ts';

export interface EmployeeFindManyQuery {
	where?: { OR?: Array<Record<string, unknown>> } & Record<string, unknown>;
	select?: Record<string, boolean>;
	orderBy?: { employeeCode?: 'asc' | 'desc' } | Array<Record<string, 'asc' | 'desc'>>;
}

export type EmployeeFindMany = (query: EmployeeFindManyQuery) => Promise<unknown[]>;

export interface EmployeeCountQuery {
	where?: Record<string, unknown>;
}

export type EmployeeCount = (query: EmployeeCountQuery) => Promise<number>;

export interface EmployeeFindUniqueQuery {
	where: { id: string };
	select?: Record<string, boolean>;
}

export type EmployeeFindUnique = (query: EmployeeFindUniqueQuery) => Promise<unknown>;

export interface EmployeeCreateArgs {
	data: {
		employeeCode: string;
		name: string;
		email: string;
		passwordHash: string;
		phone: string | null;
		role: EmployeeRole;
		locationId: string | null;
	};
	select?: Record<string, boolean>;
}

export type EmployeeCreate = (args: EmployeeCreateArgs) => Promise<unknown>;

export interface LocationFindManyQuery {
	where?: Record<string, unknown>;
	select?: Record<string, boolean>;
	orderBy?: { code?: 'asc' | 'desc' };
}

export type LocationFindMany = (query: LocationFindManyQuery) => Promise<unknown[]>;

export type LocationCount = () => Promise<number>;

export interface LocationFindUniqueQuery {
	where: { id: string };
	select?: Record<string, boolean>;
}

export type LocationFindUnique = (query: LocationFindUniqueQuery) => Promise<unknown>;

export interface VehicleFindManyQuery {
	select?: Record<string, boolean>;
	orderBy?: { createdAt?: 'asc' | 'desc' };
}

export type VehicleFindMany = (query: VehicleFindManyQuery) => Promise<unknown[]>;
export type VehicleCount = () => Promise<number>;

export interface VehicleFindUniqueQuery {
	where: { id: string };
	select?: Record<string, boolean>;
}

export type VehicleFindUnique = (query: VehicleFindUniqueQuery) => Promise<unknown>;

export interface VehicleCreateArgs {
	data: Record<string, unknown>;
	select?: Record<string, boolean>;
}

export type VehicleCreate = (args: VehicleCreateArgs) => Promise<unknown>;

export interface VehicleFindFirstQuery {
	where?: Record<string, unknown>;
	select?: Record<string, boolean>;
}

export type VehicleFindFirst = (query: VehicleFindFirstQuery) => Promise<unknown>;

export interface VehicleUpdateManyArgs {
	where?: Record<string, unknown>;
	data: Record<string, unknown>;
}

export type VehicleUpdateMany = (args: VehicleUpdateManyArgs) => Promise<{ count: number }>;

export interface VehicleHandoverCreateArgs {
	data: Record<string, unknown>;
	select?: Record<string, boolean>;
}

export type VehicleHandoverCreate = (args: VehicleHandoverCreateArgs) => Promise<unknown>;

export interface VehicleHandoverFindFirstQuery {
	where?: Record<string, unknown>;
	orderBy?: Record<string, 'asc' | 'desc'>;
	select?: Record<string, boolean>;
}

export type VehicleHandoverFindFirst = (query: VehicleHandoverFindFirstQuery) => Promise<unknown>;

export interface VehicleHandoverFindManyQuery {
	where?: Record<string, unknown>;
	orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;
	select?: Record<string, unknown>;
}

export type VehicleHandoverFindMany = (query: VehicleHandoverFindManyQuery) => Promise<unknown[]>;

export interface VehicleMovementFindManyQuery {
	where?: Record<string, unknown>;
	orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;
	select?: Record<string, unknown>;
}

export type VehicleMovementFindMany = (query: VehicleMovementFindManyQuery) => Promise<unknown[]>;

export interface VehicleStatusHistoryFindManyQuery {
	where?: Record<string, unknown>;
	orderBy?: Record<string, 'asc' | 'desc'> | Array<Record<string, 'asc' | 'desc'>>;
	select?: Record<string, unknown>;
}

export type VehicleStatusHistoryFindMany = (
	query: VehicleStatusHistoryFindManyQuery,
) => Promise<unknown[]>;

export interface VehicleHandoverUpdateManyArgs {
	where?: Record<string, unknown>;
	data: Record<string, unknown>;
}

export type VehicleHandoverUpdateMany = (
	args: VehicleHandoverUpdateManyArgs,
) => Promise<{ count: number }>;

export interface RecordCreateArgs {
	data: Record<string, unknown>;
}

export type RecordCreate = (args: RecordCreateArgs) => Promise<unknown>;

export interface RefreshTokenCreateArgs {
	data: { employeeId: string; tokenHash: string; expiresAt: Date };
	select?: Record<string, boolean>;
}

export interface RefreshTokenFindUniqueArgs {
	where: { tokenHash: string };
	select?: unknown;
}

export interface RefreshTokenUpdateManyArgs {
	where: {
		id?: string;
		employeeId?: string;
		tokenHash?: string;
		revokedAt?: null;
	};
	data: { revokedAt: Date };
}

export interface FakeDatabaseOptions {
	status?: ServiceStatus;
	onCheckHealth?: () => Promise<void> | void;
	employeeFindMany?: EmployeeFindMany;
	employeeCount?: EmployeeCount;
	employeeFindUnique?: EmployeeFindUnique;
	employeeCreate?: EmployeeCreate;
	locationFindMany?: LocationFindMany;
	locationCount?: LocationCount;
	locationFindUnique?: LocationFindUnique;
	vehicleFindMany?: VehicleFindMany;
	vehicleCount?: VehicleCount;
	vehicleFindUnique?: VehicleFindUnique;
	vehicleCreate?: VehicleCreate;
	vehicleFindFirst?: VehicleFindFirst;
	vehicleUpdateMany?: VehicleUpdateMany;
	vehicleHandoverCreate?: VehicleHandoverCreate;
	vehicleHandoverFindFirst?: VehicleHandoverFindFirst;
	vehicleHandoverFindMany?: VehicleHandoverFindMany;
	vehicleHandoverUpdateMany?: VehicleHandoverUpdateMany;
	vehicleMovementCreate?: RecordCreate;
	vehicleMovementFindMany?: VehicleMovementFindMany;
	vehicleStatusHistoryCreate?: RecordCreate;
	vehicleStatusHistoryFindMany?: VehicleStatusHistoryFindMany;
	refreshTokenCreate?: (args: RefreshTokenCreateArgs) => Promise<unknown>;
	refreshTokenFindUnique?: (args: RefreshTokenFindUniqueArgs) => Promise<unknown>;
	refreshTokenUpdateMany?: (args: RefreshTokenUpdateManyArgs) => Promise<{ count: number }>;
}

export function createFakeDatabaseService(
	options?: FakeDatabaseOptions,
): DatabaseService & { closeCalls: number; checkHealthCalls: number } {
	let closeCalls = 0;
	let checkHealthCalls = 0;
	const status = options?.status ?? ServiceStatus.UP;
	const employee = {
		...(options?.employeeFindMany === undefined ? {} : { findMany: options.employeeFindMany }),
		...(options?.employeeCount === undefined ? {} : { count: options.employeeCount }),
		...(options?.employeeFindUnique === undefined
			? {}
			: { findUnique: options.employeeFindUnique }),
		...(options?.employeeCreate === undefined ? {} : { create: options.employeeCreate }),
	};
	const location = {
		...(options?.locationFindMany === undefined ? {} : { findMany: options.locationFindMany }),
		...(options?.locationCount === undefined ? {} : { count: options.locationCount }),
		...(options?.locationFindUnique === undefined
			? {}
			: { findUnique: options.locationFindUnique }),
	};
	const vehicle = {
		...(options?.vehicleFindMany === undefined ? {} : { findMany: options.vehicleFindMany }),
		...(options?.vehicleCount === undefined ? {} : { count: options.vehicleCount }),
		...(options?.vehicleFindUnique === undefined
			? {}
			: { findUnique: options.vehicleFindUnique }),
		...(options?.vehicleCreate === undefined ? {} : { create: options.vehicleCreate }),
		...(options?.vehicleFindFirst === undefined ? {} : { findFirst: options.vehicleFindFirst }),
		...(options?.vehicleUpdateMany === undefined
			? {}
			: { updateMany: options.vehicleUpdateMany }),
	};
	const vehicleHandover = {
		...(options?.vehicleHandoverCreate === undefined
			? {}
			: { create: options.vehicleHandoverCreate }),
		...(options?.vehicleHandoverFindFirst === undefined
			? {}
			: { findFirst: options.vehicleHandoverFindFirst }),
		...(options?.vehicleHandoverFindMany === undefined
			? {}
			: { findMany: options.vehicleHandoverFindMany }),
		...(options?.vehicleHandoverUpdateMany === undefined
			? {}
			: { updateMany: options.vehicleHandoverUpdateMany }),
	};
	const vehicleMovement = {
		...(options?.vehicleMovementCreate === undefined
			? {}
			: { create: options.vehicleMovementCreate }),
		...(options?.vehicleMovementFindMany === undefined
			? {}
			: { findMany: options.vehicleMovementFindMany }),
	};
	const vehicleStatusHistory = {
		...(options?.vehicleStatusHistoryCreate === undefined
			? {}
			: { create: options.vehicleStatusHistoryCreate }),
		...(options?.vehicleStatusHistoryFindMany === undefined
			? {}
			: { findMany: options.vehicleStatusHistoryFindMany }),
	};
	const refreshToken = {
		...(options?.refreshTokenCreate === undefined
			? {}
			: { create: options.refreshTokenCreate }),
		...(options?.refreshTokenFindUnique === undefined
			? {}
			: { findUnique: options.refreshTokenFindUnique }),
		...(options?.refreshTokenUpdateMany === undefined
			? {}
			: { updateMany: options.refreshTokenUpdateMany }),
	};
	const client = {
		employee,
		location,
		vehicle,
		vehicleHandover,
		vehicleMovement,
		vehicleStatusHistory,
		refreshToken,
		$transaction: async (callback: unknown) => {
			if (typeof callback !== 'function') {
				throw new Error('Fake database only supports callback transactions');
			}
			return callback(client);
		},
	} as unknown as DatabaseService['client'];

	return {
		client,
		get closeCalls() {
			return closeCalls;
		},
		get checkHealthCalls() {
			return checkHealthCalls;
		},
		async checkHealth() {
			checkHealthCalls += 1;
			await options?.onCheckHealth?.();
			return { status };
		},
		async close() {
			closeCalls += 1;
		},
	};
}
