import { type Static, Type } from '@sinclair/typebox';
import { CustodyType, HandoverMedium, HandoverStatus } from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

const remarks = Type.Optional(Type.String({ maxLength: 500 }));

// Dispatch: a location employee (or admin/OM) scans the bike and selects either
// a runner or a logistic service, plus the intended destination.
export const createHandoverBodySchema = Type.Object(
	{
		vehicleId: fields.uuid,
		medium: Type.Optional(Type.Enum(HandoverMedium)),
		runnerId: Type.Optional(fields.uuid),
		logisticServiceVehicleNumber: Type.Optional(Type.String({ minLength: 1, maxLength: 64 })),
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
	medium: Type.Enum(HandoverMedium),
	logisticServiceVehicleNumber: Type.Union([Type.String(), Type.Null()]),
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
	expiresAt: Type.Union([fields.timestamp, Type.Null()]),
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
