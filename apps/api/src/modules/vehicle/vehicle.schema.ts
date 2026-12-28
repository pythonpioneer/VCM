import { Type } from '@sinclair/typebox';
import {
	CustodyType,
	HandoverMedium,
	HandoverStatus,
	LocationType,
	VehicleStatus,
} from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

// Public vehicle projection used by list and detail responses. QR payloads are
// the vehicle UUID itself, so no separate qrCode field is exposed.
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

export const vehicleDetailSchema = vehicleListItemSchema;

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

export const vehicleHistoryParamsSchema = Type.Object({
	vehicleId: fields.uuid,
});

export const vehicleRegistrationHistoryParamsSchema = Type.Object({
	registrationNumber: fields.registrationNumber,
});

const vehicleHistoryVehicleSchema = Type.Object({
	id: fields.uuid,
	vehicleCode: fields.vehicleCode,
	registrationNumber: fields.nullableRegistrationNumber,
	status: Type.Enum(VehicleStatus),
});

const historyLocationSchema = Type.Object({
	id: fields.uuid,
	code: fields.locationCode,
	name: fields.locationName,
	type: Type.Enum(LocationType),
});

const historyEmployeeSchema = Type.Object({
	id: fields.uuid,
	employeeCode: fields.employeeCode,
	name: fields.employeeName,
});

const nullableHistoryLocationSchema = Type.Union([historyLocationSchema, Type.Null()]);
const nullableHistoryEmployeeSchema = Type.Union([historyEmployeeSchema, Type.Null()]);

export const vehicleMovementHistoryItemSchema = Type.Object({
	id: fields.uuid,
	handoverId: fields.uuid,
	medium: Type.Enum(HandoverMedium),
	logisticServiceVehicleNumber: Type.Union([Type.String(), Type.Null()]),
	fromType: Type.Enum(CustodyType),
	fromLocation: nullableHistoryLocationSchema,
	fromEmployee: nullableHistoryEmployeeSchema,
	toType: Type.Enum(CustodyType),
	toLocation: nullableHistoryLocationSchema,
	toEmployee: nullableHistoryEmployeeSchema,
	initiatedBy: historyEmployeeSchema,
	acceptedBy: historyEmployeeSchema,
	remarks: Type.Union([Type.String(), Type.Null()]),
	movedAt: fields.timestamp,
});

export const vehicleStatusHistoryItemSchema = Type.Object({
	id: fields.uuid,
	handoverId: fields.uuid,
	fromStatus: Type.Enum(VehicleStatus),
	toStatus: Type.Enum(VehicleStatus),
	changedBy: historyEmployeeSchema,
	changedAt: fields.timestamp,
});

export const vehicleHandoverTrailItemSchema = Type.Object({
	id: fields.uuid,
	status: Type.Enum(HandoverStatus),
	medium: Type.Enum(HandoverMedium),
	logisticServiceVehicleNumber: Type.Union([Type.String(), Type.Null()]),
	fromType: Type.Enum(CustodyType),
	fromLocation: nullableHistoryLocationSchema,
	fromEmployee: nullableHistoryEmployeeSchema,
	toType: Type.Enum(CustodyType),
	toLocation: nullableHistoryLocationSchema,
	toEmployee: nullableHistoryEmployeeSchema,
	targetLocation: nullableHistoryLocationSchema,
	initiatedBy: historyEmployeeSchema,
	respondedBy: nullableHistoryEmployeeSchema,
	remarks: Type.Union([Type.String(), Type.Null()]),
	expiresAt: Type.Union([fields.timestamp, Type.Null()]),
	createdAt: fields.timestamp,
	respondedAt: Type.Union([fields.timestamp, Type.Null()]),
});

export const vehicleHistoryResponseSchema = Type.Object({
	vehicle: vehicleHistoryVehicleSchema,
	movements: Type.Array(vehicleMovementHistoryItemSchema),
	statusHistory: Type.Array(vehicleStatusHistoryItemSchema),
	handovers: Type.Array(vehicleHandoverTrailItemSchema),
});
