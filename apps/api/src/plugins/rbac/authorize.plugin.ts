import type { EmployeeRole } from '@vcm/database/client';
import type { FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import type { Permission } from '#/config/rbac/permissions.ts';
import { hasPermission } from '#/config/rbac/role-permissions.ts';
import { StatusCode } from '#/constants/statusCode.ts';
import { HttpError } from '#/lib/errors/http-error.ts';

export const authorizePlugin = fp(async (app) => {
	app.decorate('authorize', (permissions: Permission[]) => {
		return async (request: FastifyRequest) => {
			const auth = request.auth;

			if (!auth) {
				throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
			}

			const allowed = permissions.every((permission) =>
				hasPermission(auth.role as EmployeeRole, permission),
			);

			if (!allowed) {
				throw new HttpError(StatusCode.FORBIDDEN, 'Insufficient permissions');
			}
		};
	});

	app.decorate('authorizeAny', (permissions: Permission[]) => {
		return async (request: FastifyRequest) => {
			const auth = request.auth;

			if (!auth) {
				throw new HttpError(StatusCode.UNAUTHORIZED, 'Authentication required');
			}

			const allowed = permissions.some((permission) =>
				hasPermission(auth.role as EmployeeRole, permission),
			);

			if (!allowed) {
				throw new HttpError(StatusCode.FORBIDDEN, 'Insufficient permissions');
			}
		};
	});
});
