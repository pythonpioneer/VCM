import { EmployeeRole } from '@vcm/database/client';
import type { FastifyInstance } from 'fastify';
import type { FastifyRequest } from 'fastify/types/request.js';
import fp from 'fastify-plugin';
import { StatusCode } from '#/constants/statusCode.ts';
import { verifyAccessToken } from '#/lib/auth/jwt.ts';
import { HttpError } from '#/lib/errors/http-error.ts';
import { getAccessTokenFromRequest } from '#/modules/auth/auth.cookies.ts';

const EMPLOYEE_ROLES = new Set<string>(Object.values(EmployeeRole));

function isEmployeeRole(value: string): value is EmployeeRole {
	return EMPLOYEE_ROLES.has(value);
}

export const authenticatePlugin = fp(
	async (app: FastifyInstance) => {
		app.decorateRequest('auth', null);

		app.decorate('authenticate', async (request: FastifyRequest) => {
			const accessToken = getAccessTokenFromRequest(request);

			if (!accessToken) {
				throw new HttpError(StatusCode.UNAUTHORIZED, 'Access token is required');
			}

			let payload: ReturnType<typeof verifyAccessToken>;

			try {
				payload = verifyAccessToken(accessToken);
			} catch {
				throw new HttpError(StatusCode.UNAUTHORIZED, 'Invalid or expired access token');
			}

			if (!payload?.sub || !payload.role) {
				throw new HttpError(StatusCode.UNAUTHORIZED, 'Invalid access token');
			}

			if (!isEmployeeRole(payload.role)) {
				throw new HttpError(StatusCode.UNAUTHORIZED, 'Invalid access token');
			}

			request.auth = {
				employeeId: payload.sub,
				role: payload.role,
				locationId: payload.locationId ?? null,
			};
		});
	},
	{ name: 'authenticate' },
);
