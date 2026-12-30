import { type StaticDecode, Type } from '@sinclair/typebox';
import { fields } from '@vcm/shared/validationSchema/fields';

export const NodeEnv = {
	Development: 'development',
	Production: 'production',
	Stage: 'stage',
	Test: 'test',
} as const;

export const NODE_ENVS = Object.values(NodeEnv);

export const portValidationSchema = Type.Number({
	minimum: 1,
	maximum: 65535,
	default: 3000,
});

// validate the node environment
// no defaults
export const envVarValidationSchema = Type.Enum(NodeEnv);

export const LogLevel = {
	Trace: 'trace',
	Debug: 'debug',
	Info: 'info',
	Warn: 'warn',
	Error: 'error',
	Fatal: 'fatal',
	Silent: 'silent',
} as const;

export const LOG_LEVELS = Object.values(LogLevel);

// pino accepts these levels; `silent` disables logging entirely.
export const logLevelValidationSchema = Type.Enum(LogLevel, {
	default: LogLevel.Info,
});

// Fraction of low-level logs to keep. 1 keeps everything, 0 drops all
// trace/debug lines while leaving info and above untouched.
export const logSamplingRateValidationSchema = Type.Number({
	minimum: 0,
	maximum: 1,
	default: 1,
});

// Optional local-only seeding of dummy locations/employees at API startup.
export const seedDummyEmployeesValidationSchema = Type.Boolean({
	default: false,
});

// Shared dummy employee password, required when seeding is enabled.
export const seedEmployeePasswordValidationSchema = fields.password;

export const jwtAccessSecretValidationSchema = Type.String({
	minLength: 32,
});

export const accessTokenTtlValidationSchema = Type.Number({
	minimum: 60,
	maximum: 86_400,
	default: 900,
});

export const refreshTokenTtlValidationSchema = Type.Number({
	minimum: 300,
	maximum: 2_592_000,
	default: 604_800,
});

// Secure flag for auth cookies. Defaults to true (fail-safe); local/HTTP
// environments must set COOKIE_SECURE=false explicitly in their .env.
export const cookieSecureValidationSchema = Type.Boolean({
	default: true,
});

export const redisConnectTimeoutMsValidationSchema = Type.Number({
	minimum: 100,
	maximum: 30_000,
	default: 2000,
});

export const redisPingTimeoutMsValidationSchema = Type.Number({
	minimum: 100,
	maximum: 30_000,
	default: 2000,
});

// Avoid repeated Redis connect attempts during outages; cache reads/writes
// already fall back to the database.
export const redisUnavailableCooldownMsValidationSchema = Type.Number({
	minimum: 0,
	maximum: 300_000,
	default: 5000,
});

// schema to validate env vars
export const envSchema = Type.Object({
	NODE_ENV: envVarValidationSchema,
	PORT: portValidationSchema,
	HOST: Type.String({ minLength: 1, default: '0.0.0.0' }),
	SERVICE_NAME: Type.String({ minLength: 1, default: 'vcm-api' }),
	SERVICE_VERSION: Type.String({ minLength: 1, default: '1.0.0' }),
	LOG_LEVEL: logLevelValidationSchema,
	LOG_SAMPLE_RATE: logSamplingRateValidationSchema,
	DATABASE_URL: Type.String({ minLength: 1 }),
	REDIS_URL: Type.String({ minLength: 1 }),
	REDIS_CONNECT_TIMEOUT_MS: redisConnectTimeoutMsValidationSchema,
	REDIS_PING_TIMEOUT_MS: redisPingTimeoutMsValidationSchema,
	REDIS_UNAVAILABLE_COOLDOWN_MS: redisUnavailableCooldownMsValidationSchema,
	JWT_ACCESS_SECRET: jwtAccessSecretValidationSchema,
	ACCESS_TOKEN_TTL_SECONDS: accessTokenTtlValidationSchema,
	REFRESH_TOKEN_TTL_SECONDS: refreshTokenTtlValidationSchema,
	COOKIE_SECURE: cookieSecureValidationSchema,
	SEED_DUMMY_EMPLOYEES: seedDummyEmployeesValidationSchema,
	SEED_EMPLOYEE_PASSWORD: Type.Optional(seedEmployeePasswordValidationSchema),
});

export type Env = StaticDecode<typeof envSchema>;
