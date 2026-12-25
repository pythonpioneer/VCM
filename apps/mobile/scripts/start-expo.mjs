import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_PORT = 3002;
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const expoCli = require.resolve('expo/bin/cli');
const envPath = path.join(projectRoot, '.env');

if (existsSync(envPath)) {
	// Existing process env variables take precedence over .env values.
	process.loadEnvFile(envPath);
}

/**
 * Expo only reads a port from CLI flags or RCT_METRO_PORT, not from a plain
 * PORT variable, so resolve PORT here and pass it to `expo start`.
 */
function resolvePort(raw) {
	const value = raw?.trim();
	if (!value) {
		return DEFAULT_PORT;
	}

	const port = Number(value);
	if (!Number.isInteger(port) || port < 1 || port > 65_535) {
		throw new Error(
			`Invalid PORT "${raw}" in apps/mobile/.env; expected an integer between 1 and 65535.`,
		);
	}

	return port;
}

let port;
try {
	port = resolvePort(process.env.PORT);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}

const child = spawn(
	process.execPath,
	[expoCli, 'start', '--port', String(port), ...process.argv.slice(2)],
	{
		cwd: projectRoot,
		stdio: 'inherit',
		env: process.env,
	},
);

// Forward termination signals so Ctrl+C and process managers stop Metro cleanly.
for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => {
		if (!child.killed) {
			child.kill(signal);
		}
	});
}

child.on('error', (error) => {
	console.error(`Failed to start Expo: ${error.message}`);
	process.exit(1);
});

child.on('exit', (code) => {
	process.exit(code ?? 0);
});
