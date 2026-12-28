import { Type } from '@sinclair/typebox';
import { fields } from '@vcm/shared/validationSchema/fields';

export const qrParamsSchema = Type.Object({
	entityId: fields.uuid,
});

export const vehicleQrParamsSchema = Type.Object({
	registrationNumber: fields.registrationNumber,
});

export const qrCodeResponseSchema = Type.Object({
	qrCode: fields.uuid,
});
