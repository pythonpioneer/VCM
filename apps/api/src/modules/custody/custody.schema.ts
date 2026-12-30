import { type Static, Type } from '@sinclair/typebox';
import {
	CustodyType,
	HandoverMedium,
	HandoverStatus,
	LocationType,
	VehicleStatus,
} from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

const remarks = Type.Optional(Type.String({ maxLength: 500 }));

// Dispatch: a location employee (or admin/OM) scans the bike (vehicleId UUID)
// or enters its alphanumeric RC number, then selects either a runner or a
// logistic service plus the intended destination. Exactly one vehicle
// identifier is enforced in the service layer.
export const createHandoverBodySchema = Type.Object(
	{
		vehicleId: Type.Optional(fields.uuid),
		registrationNumber: Type.Optional(fields.registrationNumber),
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

const handoverVehicleSummarySchema = Type.Object({
	id: fields.uuid,
	vehicleCode: fields.vehicleCode,
	brand: fields.vehicleBrand,
	model: fields.vehicleModel,
	variant: fields.nullableVehicleVariant,
	color: fields.nullableVehicleColor,
	registrationNumber: fields.nullableRegistrationNumber,
	status: Type.Enum(VehicleStatus),
});

const handoverLocationSummarySchema = Type.Object({
	id: fields.uuid,
	code: fields.locationCode,
	name: fields.locationName,
	type: Type.Enum(LocationType),
});

const handoverEmployeeSummarySchema = Type.Object({
	id: fields.uuid,
	employeeCode: fields.employeeCode,
	name: fields.employeeName,
});

const nullableHandoverLocationSummarySchema = Type.Union([
	handoverLocationSummarySchema,
	Type.Null(),
]);

const pendingHandoverItemSchema = Type.Object({
	...handoverResponseDataSchema.properties,
	vehicle: handoverVehicleSummarySchema,
	fromLocation: nullableHandoverLocationSummarySchema,
	toLocation: nullableHandoverLocationSummarySchema,
	targetLocation: nullableHandoverLocationSummarySchema,
	toEmployee: Type.Union([handoverEmployeeSummarySchema, Type.Null()]),
	initiatedBy: handoverEmployeeSummarySchema,
});

export const pendingHandoverListResponseSchema = Type.Object({
	handovers: Type.Array(pendingHandoverItemSchema),
	total: Type.Integer({ minimum: 0 }),
});

export type PendingHandoverListResponse = Static<typeof pendingHandoverListResponseSchema>;
export type CreateHandoverBody = Static<typeof createHandoverBodySchema>;
export type DropoffHandoverBody = Static<typeof dropoffHandoverBodySchema>;
export type AcceptHandoverBody = Static<typeof acceptHandoverBodySchema>;
