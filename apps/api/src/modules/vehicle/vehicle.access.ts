import { EmployeeRole } from '@vcm/database/client';
import { Permission } from '#/config/rbac/permissions.ts';
import { hasPermission } from '#/config/rbac/role-permissions.ts';
import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import type { AuthContext } from '#/types/fastify.ts';

export type VehicleAccessScope =
	| { type: 'ALL' }
	| { type: 'LOCATION'; locationId: string }
	| { type: 'CUSTODY'; employeeId: string };

export function getVehicleAccessScope(auth: AuthContext): VehicleAccessScope {
	const role = auth.role;
	if (role === undefined) {
		throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
	}

	if (hasPermission(role, Permission.VEHICLE_READ_ANY)) {
		return { type: 'ALL' };
	}

	if (!hasPermission(role, Permission.VEHICLE_READ_LOCATION)) {
		throw new HttpError(StatusCode.FORBIDDEN, 'Insufficient vehicle access permissions');
	}

	if (role === EmployeeRole.RUNNER) {
		return {
			type: 'CUSTODY',
			employeeId: auth.employeeId,
		};
	}

	if (!auth.locationId) {
		throw new HttpError(StatusCode.FORBIDDEN, 'No location assigned to employee');
	}

	return {
		type: 'LOCATION',
		locationId: auth.locationId,
	};
}
