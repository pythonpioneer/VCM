import { type StaticDecode, Type } from '@sinclair/typebox';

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
});

export type Env = StaticDecode<typeof envSchema>;
