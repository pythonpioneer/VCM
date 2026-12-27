import { Type } from '@sinclair/typebox';
import { VehicleStatus } from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

// Public vehicle projection used by list responses. QR code is omitted from list
// responses to avoid exposing scannable credentials broadly.
export const vehicleListItemSchema = Type.Object({
	id: fields.uuid,
	vehicleCode: fields.vehicleCode,
	chassisNumber: fields.chassisNumber,
	engineNumber: fields.nullableEngineNumber,
	registrationNumber: fields.nullableRegistrationNumber,
	brand: fields.vehicleBrand,
	model: fields.vehicleModel,
	variant: fields.nullableVehicleVariant,
	color: fields.nullableVehicleColor,
	status: Type.Enum(VehicleStatus),
	procurementLocationId: fields.uuid,
	procurementLocationName: fields.locationName,
	registeredById: fields.uuid,
	registeredByPersonName: fields.employeeName,
	currentLocationId: fields.nullableUuid,
	currentLocationName: Type.Union([fields.locationName, Type.Null()]),
	currentCustodianId: fields.nullableUuid,
	currentCustodianName: Type.Union([fields.employeeName, Type.Null()]),
	createdAt: fields.timestamp,
	updatedAt: fields.timestamp,
});

// Detail/create projection includes qrCode for authorized scan/lookup flows.
export const vehicleDetailSchema = Type.Object({
	...vehicleListItemSchema.properties,
	qrCode: fields.uuid,
});

export const vehicleListResponseSchema = Type.Object({
	vehicles: Type.Array(vehicleListItemSchema),
	total: Type.Integer({ minimum: 0 }),
});

export const vehicleListQuerySchema = Type.Object({
	search: Type.Optional(fields.search),
	locationCode: Type.Optional(fields.locationCode),
	locationName: Type.Optional(fields.locationName),
	addedBy: Type.Optional(fields.search),
	addedFrom: Type.Optional(fields.timestamp),
	addedTo: Type.Optional(fields.timestamp),
	sortBy: Type.Optional(fields.vehicleSortBy),
	sortOrder: Type.Optional(fields.sortOrder),
});

export const vehicleCreateBodySchema = Type.Object({
	vehicleCode: fields.vehicleCode,
	chassisNumber: fields.chassisNumber,
	engineNumber: Type.Optional(fields.nullableEngineNumber),
	registrationNumber: Type.Optional(fields.nullableRegistrationNumber),
	brand: fields.vehicleBrand,
	model: fields.vehicleModel,
	variant: Type.Optional(fields.nullableVehicleVariant),
	color: Type.Optional(fields.nullableVehicleColor),
	status: Type.Optional(Type.Enum(VehicleStatus)),
	procurementLocationId: fields.uuid,
});

export const vehicleParamsSchema = Type.Object({
	vehicleId: fields.uuid,
});

export const vehicleQrCodeResponseSchema = Type.Object({
	qrCode: fields.uuid,
});
