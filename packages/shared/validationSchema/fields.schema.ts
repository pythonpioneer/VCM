import { Type } from '@sinclair/typebox';

const uuid = Type.String({ format: 'uuid' });
const phone = Type.String();

export const fields = {
	uuid,

	nullableUuid: Type.Union([uuid, Type.Null()]),

	employeeCode: Type.String({
		minLength: 1,
		maxLength: 50,
	}),

	employeeName: Type.String({
		minLength: 2,
		maxLength: 100,
	}),

	loginIdentifier: Type.String({
		minLength: 1,
		maxLength: 254,
	}),

	token: Type.String({
		minLength: 32,
		maxLength: 512,
	}),

	email: Type.String({
		format: 'email',
		maxLength: 254,
	}),

	password: Type.String({
		minLength: 8,
		maxLength: 128,
	}),

	phone,

	nullablePhone: Type.Union([phone, Type.Null()]),

	location: Type.String(),

	locationCode: Type.String({
		minLength: 1,
		maxLength: 100,
	}),

	locationName: Type.String({
		minLength: 1,
		maxLength: 200,
	}),

	search: Type.String({
		minLength: 1,
		maxLength: 254,
	}),

	locationId: uuid,

	nullableLocationId: Type.Union([uuid, Type.Null()]),

	timestamp: Type.String({ format: 'date-time' }),
};
