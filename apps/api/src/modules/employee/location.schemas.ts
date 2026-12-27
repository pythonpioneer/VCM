import { Type } from '@sinclair/typebox';
import { LocationType } from '@vcm/database/client';
import { fields } from '@vcm/shared/validationSchema/fields';

export const locationListItemSchema = Type.Object({
	id: fields.uuid,
	code: fields.locationCode,
	name: fields.locationName,
	type: Type.Enum(LocationType),
	isActive: Type.Boolean(),
	createdAt: fields.timestamp,
	updatedAt: fields.timestamp,
});

export const locationListResponseSchema = Type.Object({
	locations: Type.Array(locationListItemSchema),
	total: Type.Integer({ minimum: 0 }),
});
