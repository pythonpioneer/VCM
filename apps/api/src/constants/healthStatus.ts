// Liveness/readiness state reported by service probes.
export const ServiceStatus = {
	UP: 'up',
	DOWN: 'down',
} as const;

export type ServiceStatus = (typeof ServiceStatus)[keyof typeof ServiceStatus];

// Aggregate health classification reported by health endpoints.
export const HealthStatus = {
	HEALTHY: 'healthy',
	UNHEALTHY: 'unhealthy',
	DEGRADED: 'degraded',
} as const;

export type HealthStatus = (typeof HealthStatus)[keyof typeof HealthStatus];
