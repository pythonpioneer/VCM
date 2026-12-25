import { Type } from '@sinclair/typebox';
import { EmployeeRole } from '@vcm/database/client';

// Public projection for employee lists. Password hashes and QR credentials
// are intentionally absent because they are critical authentication material.
export const employeeListItemSchema = Type.Object({
	id: Type.String({ format: 'uuid' }),
	employeeCode: Type.String(),
	name: Type.String(),
	email: Type.String({ format: 'email' }),
	phone: Type.Union([Type.String(), Type.Null()]),
	role: Type.Enum(EmployeeRole),
	locationId: Type.Union([Type.String({ format: 'uuid' }), Type.Null()]),
	isActive: Type.Boolean(),
	createdAt: Type.String({ format: 'date-time' }),
	updatedAt: Type.String({ format: 'date-time' }),
});

export const employeeListResponseSchema = Type.Array(employeeListItemSchema);
