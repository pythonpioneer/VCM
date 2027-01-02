import { Type } from '@sinclair/typebox';

const uuid = Type.String({ format: 'uuid' });
const phone = Type.String();

// RC numbers are case-insensitive alphanumeric identifiers. Clients trim input
// before sending; the pattern keeps punctuation and whitespace out of the domain.
const registrationNumber = Type.String({
	minLength: 3,
	maxLength: 50,
	pattern: '^[A-Za-z0-9]+$',
});

export const fields = {
	uuid,

	nullableUuid: Type.Union([uuid, Type.Null()]),

	employeeCode: Type.String({
		minLength: 3,
		maxLength: 50,
		pattern: '^\\s*(ADM|OM|WH|RN|WS|SR|VW|adm|om|wh|rn|ws|sr|vw)-[0-9]+\\s*$',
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

	vehicleSortBy: Type.Union([Type.Literal('createdAt'), Type.Literal('vehicleName')]),

	sortOrder: Type.Union([Type.Literal('asc'), Type.Literal('desc')]),

	locationId: uuid,

	nullableLocationId: Type.Union([uuid, Type.Null()]),

	vehicleCode: Type.String({
		minLength: 3,
		maxLength: 50,
		pattern: '^\\s*(VEH|veh)-[A-Za-z0-9-]+\\s*$',
	}),

	chassisNumber: Type.String({
		minLength: 3,
		maxLength: 100,
	}),

	engineNumber: Type.String({
		minLength: 3,
		maxLength: 100,
	}),

	nullableEngineNumber: Type.Union([
		Type.String({
			minLength: 3,
			maxLength: 100,
		}),
		Type.Null(),
	]),

	registrationNumber,

	nullableRegistrationNumber: Type.Union([registrationNumber, Type.Null()]),

	vehicleBrand: Type.String({
		minLength: 1,
		maxLength: 100,
	}),

	vehicleModel: Type.String({
		minLength: 1,
		maxLength: 100,
	}),

	vehicleVariant: Type.String({
		minLength: 1,
		maxLength: 100,
	}),

	nullableVehicleVariant: Type.Union([
		Type.String({
			minLength: 1,
			maxLength: 100,
		}),
		Type.Null(),
	]),

	vehicleColor: Type.String({
		minLength: 1,
		maxLength: 50,
	}),

	nullableVehicleColor: Type.Union([
		Type.String({
			minLength: 1,
			maxLength: 50,
		}),
		Type.Null(),
	]),

	timestamp: Type.String({ format: 'date-time' }),
};

// AJV validates `fields.email` format inside Fastify, but standalone scripts
// (for example operator bootstrap CLIs) have no format registry, so share the
// same practical email rule as a plain function.
const EMAIL_ADDRESS_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_ADDRESS_MAX_LENGTH = 254;

export function isValidEmailAddress(value: string): boolean {
	return (
		value.length > 0 &&
		value.length <= EMAIL_ADDRESS_MAX_LENGTH &&
		EMAIL_ADDRESS_PATTERN.test(value)
	);
}
