import { AsyncLocalStorage } from 'node:async_hooks';
import { hostname } from 'node:os';

import pino from 'pino';

import { env } from '#/config/env/env.ts';

export interface LogContext {
	reqId?: string;
}

const logContextStorage = new AsyncLocalStorage<LogContext>();

export function runWithLogContext<T>(context: LogContext, callback: () => T): T {
	return logContextStorage.run(context, callback);
}

export function getLogContext(): LogContext {
	return logContextStorage.getStore() ?? {};
}

const NODE_ENV = env.NODE_ENV;
const SERVICE_NAME = env.SERVICE_NAME;
const SERVICE_VERSION = env.SERVICE_VERSION;
const LOG_SAMPLE_RATE = env.LOG_SAMPLE_RATE;
const LOG_LEVEL = env.LOG_LEVEL;

const INFO_LEVEL = 30;

/**
 * Optional low-severity sampling for high-throughput deployments. Only
 * `trace`/`debug` lines are sampled; `info` and above are never dropped.
 * Values outside [0, 1] are ignored so a bad env var cannot silence the app.
 */
function resolveLowLevelSampleRate(): number {
	const raw = LOG_SAMPLE_RATE;
	if (raw === undefined) {
		return 1;
	}

	const sampleRate = Number(raw);
	if (!Number.isFinite(sampleRate) || sampleRate < 0 || sampleRate > 1) {
		return 1;
	}

	return sampleRate;
}

const LOW_LEVEL_SAMPLE_RATE = resolveLowLevelSampleRate();

/**
 * Level policy by environment:
 * - test: silent, so the test runner output stays readable.
 * - otherwise: the validated `LOG_LEVEL` from the environment.
 */
function resolveLevel(): pino.LevelWithSilent {
	if (NODE_ENV === 'test') {
		return 'silent';
	}

	return LOG_LEVEL;
}

/**
 * Secrets, credentials, tokens and cookies must never reach log storage.
 * Deep wildcard paths cover nested objects; headers are covered explicitly.
 */
const REDACT_PATHS = [
	'password',
	'*.password',
	'**.password',
	'pwd',
	'*.pwd',
	'**.pwd',
	'secret',
	'*.secret',
	'**.secret',
	'token',
	'*.token',
	'**.token',
	'accessToken',
	'*.accessToken',
	'**.accessToken',
	'access_token',
	'*.access_token',
	'**.access_token',
	'refreshToken',
	'*.refreshToken',
	'**.refreshToken',
	'refresh_token',
	'*.refresh_token',
	'**.refresh_token',
	'authorization',
	'*.authorization',
	'**.authorization',
	'AUTHORIZATION',
	'*.AUTHORIZATION',
	'**.AUTHORIZATION',
	'cookie',
	'*.cookie',
	'**.cookie',
	'Cookie',
	'*.Cookie',
	'**.Cookie',
	'apiKey',
	'*.apiKey',
	'**.apiKey',
	'api_key',
	'*.api_key',
	'**.api_key',
	'API_KEY',
	'*.API_KEY',
	'**.API_KEY',
	'sessionId',
	'*.sessionId',
	'**.sessionId',
	'session_id',
	'*.session_id',
	'**.session_id',
	'clientSecret',
	'*.clientSecret',
	'**.clientSecret',
	'client_secret',
	'*.client_secret',
	'**.client_secret',
	'privateKey',
	'*.privateKey',
	'**.privateKey',
	'private_key',
	'*.private_key',
	'**.private_key',
	'req.headers.authorization',
	'req.headers.cookie',
	'req.headers["x-api-key"]',
	'req.headers["proxy-authorization"]',
	'req.headers["x-csrf-token"]',
	'res.headers["set-cookie"]',
] as const;

interface SerializableRequest {
	method?: string;
	url?: string;
	host?: string;
	ip?: string;
	socket?: { remotePort?: number } | null;
	routeOptions?: { url?: string };
}

interface SerializableReply {
	statusCode?: number;
}

/**
 * Whitelists request fields. Logging whole headers/bodies is the usual source
 * of leaked credentials and unbounded log volume, so only routing metadata is
 * serialized here.
 */
function serializeRequest(request: SerializableRequest) {
	return {
		method: request.method,
		url: request.url,
		host: request.host,
		remoteAddress: request.ip,
		remotePort: request.socket?.remotePort,
		route: request.routeOptions?.url,
	};
}

function serializeResponse(reply: SerializableReply) {
	return {
		statusCode: reply.statusCode,
	};
}

const isDevelopment = NODE_ENV === 'development';

export const loggerOptions: pino.LoggerOptions = {
	level: resolveLevel(),
	base: {
		service: SERVICE_NAME,
		env: NODE_ENV,
		version: SERVICE_VERSION,
		pid: process.pid,
		hostname: hostname(),
	},
	timestamp: pino.stdTimeFunctions.epochTime,
	serializers: {
		err: pino.stdSerializers.err,
		req: serializeRequest,
		res: serializeResponse,
	},
	redact: {
		paths: [...REDACT_PATHS],
		censor: '[REDACTED]',
	},
	mixin: getLogContext,
	hooks: {
		logMethod(args, method, level) {
			if (
				level < INFO_LEVEL &&
				LOW_LEVEL_SAMPLE_RATE < 1 &&
				Math.random() >= LOW_LEVEL_SAMPLE_RATE
			) {
				return;
			}

			method.apply(this, args);
		},
	},
	depthLimit: 5,
	edgeLimit: 100,
	...(isDevelopment
		? {
				transport: {
					target: 'pino-pretty',
					options: {
						colorize: true,
						translateTime: 'SYS:standard',
						ignore: 'pid,hostname',
					},
				},
			}
		: {}),
};

const loggerInstance = pino(loggerOptions);

export default loggerInstance;
