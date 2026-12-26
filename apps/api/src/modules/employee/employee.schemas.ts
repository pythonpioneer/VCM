import { Type } from '@sinclair/typebox';
import { EmployeeRole } from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

// Public projection for employee lists. Password hashes and QR credentials
// are intentionally absent because they are critical authentication material.
export const employeeListItemSchema = Type.Object({
	id: fields.uuid,
	employeeCode: fields.employeeCode,
	name: fields.employeeName,
	email: fields.email,
	phone: fields.nullablePhone,
	role: Type.Enum(EmployeeRole),
	locationId: fields.nullableLocationId,
	isActive: Type.Boolean(),
	createdAt: fields.timestamp,
	updatedAt: fields.timestamp,
});

export const employeeListResponseSchema = Type.Array(employeeListItemSchema);

export const employeeCreateBodySchema = Type.Object({
	employeeCode: fields.employeeCode,
	name: fields.employeeName,
	email: fields.email,
	password: fields.password,
	phone: Type.Optional(fields.nullablePhone),
	role: Type.Enum(EmployeeRole),
	locationId: fields.locationId,
});
