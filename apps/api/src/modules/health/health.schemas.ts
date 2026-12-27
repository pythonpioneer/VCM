import { Type } from '@sinclair/typebox';
import { ServiceStatus } from '#/constants/healthStatus.ts';

const serviceHealthSchema = Type.Object({
	status: Type.Enum(ServiceStatus),
});

// "/live" route
export const liveHealthSchema = Type.Object({
	status: Type.Literal(ServiceStatus.UP),
});

// "/health" and "/ready" and "/startup"
export const readyHealthSchema = Type.Object({
	status: Type.Enum(ServiceStatus),
	uptime: Type.Number(),
	timestamp: Type.Number(),
	services: Type.Object({
		postgres: serviceHealthSchema,
		redis: serviceHealthSchema,
	}),
});
