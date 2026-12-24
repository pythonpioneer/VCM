import { hostname } from 'node:os';

import pino from 'pino';

function readEnv(name: string, fallback: string): string {
	const value = process.env[name];
	if (typeof value !== 'string' || value.length === 0) {
		return fallback;
	}
	return value;
}

const NODE_ENV = readEnv('NODE_ENV', 'unknown');
const SERVICE_NAME = readEnv('SERVICE_NAME', 'vcm-api');
const SERVICE_VERSION = readEnv('SERVICE_VERSION', '1.0.0');

const destination = pino.destination({ dest: 2, sync: true, minLength: 0 });

const bootstrapLogger = pino(
	{
		level: 'fatal',
		base: {
			service: SERVICE_NAME,
			env: NODE_ENV,
			version: SERVICE_VERSION,
			pid: process.pid,
			hostname: hostname(),
		},
		timestamp: pino.stdTimeFunctions.epochTime,
	},
	destination,
);

export function flushBootstrapLogs(): void {
	destination.flushSync();
}

export { bootstrapLogger };
export default bootstrapLogger;
