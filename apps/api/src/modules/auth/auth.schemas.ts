import { Type } from '@sinclair/typebox';
import { EmployeeRole } from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

const authenticatedEmployeeSchema = Type.Object({
	id: fields.uuid,
	employeeCode: fields.employeeCode,
	name: fields.employeeName,
	email: fields.email,
	phone: fields.nullablePhone,
	role: Type.Enum(EmployeeRole),
	locationId: fields.nullableLocationId,
});

export const loginBodySchema = Type.Object({
	identifier: fields.loginIdentifier,
	password: fields.password,
});

export const loginResponseSchema = Type.Object({
	accessToken: Type.String({ minLength: 1 }),
	refreshToken: fields.token,
	tokenType: Type.Literal('Bearer'),
	expiresIn: Type.Integer({ minimum: 1 }),
	employee: authenticatedEmployeeSchema,
});

// Native clients send the refresh token in the JSON body, so every field is optional.
export const refreshTokenBodySchema = Type.Object(
	{
		refreshToken: Type.Optional(fields.token),
	},
	{
		description:
			'Optional JSON body for native clients. Provide refreshToken when the HttpOnly cookie is not used.',
	},
);

// Fastify converts a missing request body to null for validation, so cookie-only
// requests need the body schema to accept null explicitly.
export const optionalRefreshTokenBodySchema = Type.Union([refreshTokenBodySchema, Type.Null()]);

// @fastify/swagger treats `cookies` as documentation-only; Fastify itself does not validate it.
export const refreshTokenCookieSchema = Type.Object(
	{
		vcm_refresh_token: Type.Optional(fields.token),
	},
	{
		description: 'HttpOnly refresh token cookie issued by the API and sent by web clients.',
	},
);
