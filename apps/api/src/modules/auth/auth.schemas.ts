import { Type } from '@sinclair/typebox';
import { fields } from '@vcm/shared/validationSchema/fields';

export const loginBodySchema = Type.Object({
	email: fields.email,
	phone: Type.Optional(fields.phone),
	password: fields.password,
});

export const loginResponseSchema = Type.Object({
	received: Type.Boolean(),
});
