import { type Static, Type } from '@sinclair/typebox';
import { CustodyType, HandoverStatus } from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

const remarks = Type.Optional(Type.String({ maxLength: 500 }));

// Dispatch: a location employee (or admin/OM) scans the bike and runner QR,
// then selects the intended destination from a dropdown.
export const createHandoverBodySchema = Type.Object(
	{
		vehicleId: fields.uuid,
		runnerId: fields.uuid,
		destinationLocationId: fields.uuid,
		remarks,
	},
	{ additionalProperties: false },
);

// Dropoff: the runner scans the destination location QR once they arrive.
export const dropoffHandoverBodySchema = Type.Object(
	{
		locationId: fields.uuid,
	},
	{ additionalProperties: false },
);

// Accept: the target (runner for pickup, location staff/admin/OM for dropoff)
// scans the bike QR to confirm custody.
export const acceptHandoverBodySchema = Type.Object(
	{
		vehicleId: fields.uuid,
	},
	{ additionalProperties: false },
);

export const handoverResponseDataSchema = Type.Object({
	id: fields.uuid,
	vehicleId: fields.uuid,
	status: Type.Enum(HandoverStatus),
	fromType: Type.Enum(CustodyType),
	fromLocationId: fields.nullableUuid,
	fromEmployeeId: fields.nullableUuid,
	toType: Type.Enum(CustodyType),
	toLocationId: fields.nullableUuid,
	toEmployeeId: fields.nullableUuid,
	targetLocationId: fields.nullableUuid,
	initiatedById: fields.uuid,
	respondedById: fields.nullableUuid,
	remarks: Type.Union([Type.String(), Type.Null()]),
	expiresAt: fields.timestamp,
	createdAt: fields.timestamp,
	respondedAt: Type.Union([fields.timestamp, Type.Null()]),
});

export const handoverResponseSchema = Type.Object({
	success: Type.Literal(true),
	data: handoverResponseDataSchema,
});

export type CreateHandoverBody = Static<typeof createHandoverBodySchema>;
export type DropoffHandoverBody = Static<typeof dropoffHandoverBodySchema>;
export type AcceptHandoverBody = Static<typeof acceptHandoverBodySchema>;
