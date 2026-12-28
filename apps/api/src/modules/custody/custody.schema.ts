import { type Static, Type } from '@sinclair/typebox';

const commonProperties = {
	vehicleId: Type.String({ format: 'uuid' }),
	remarks: Type.Optional(Type.String({ maxLength: 500 })),
};

export const createHandoverBodySchema = Type.Union([
	Type.Object(
		{
			...commonProperties,
			toType: Type.Literal('LOCATION'),
			toLocationId: Type.String({ format: 'uuid' }),
		},
		{
			additionalProperties: false,
		},
	),

	Type.Object(
		{
			...commonProperties,
			toType: Type.Literal('EMPLOYEE'),
			toEmployeeId: Type.String({ format: 'uuid' }),
		},
		{
			additionalProperties: false,
		},
	),
]);

export type CreateHandoverBody = Static<typeof createHandoverBodySchema>;
