import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_PORT = 3000;
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

// Next does not read the CLI port from .env, so load it here before resolving PORT.
const envPath = path.join(projectRoot, '.env');
if (existsSync(envPath)) {
	// Existing process env variables take precedence over .env values.
	process.loadEnvFile(envPath);
}

/**
 * Reject malformed ports early instead of letting the dev server silently use
 * another port.
 */
function resolvePort(raw) {
	const value = raw?.trim();
	if (!value) {
		return DEFAULT_PORT;
	}

	const port = Number(value);
	if (!Number.isInteger(port) || port < 1 || port > 65_535) {
		throw new Error(
			`Invalid PORT "${raw}" in apps/site/.env; expected an integer between 1 and 65535.`,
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

const [command, ...args] = process.argv.slice(2);
if (!command) {
	console.error('Usage: node ./scripts/start-next.mjs <dev|start> [next args]');
	process.exit(1);
}

const child = spawn(process.execPath, [nextBin, command, '--port', String(port), ...args], {
	cwd: projectRoot,
	stdio: 'inherit',
	env: process.env,
});

// Forward termination signals so Ctrl+C and process managers stop Next cleanly.
for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => {
		if (!child.killed) {
			child.kill(signal);
		}
	});
}

child.on('error', (error) => {
	console.error(`Failed to start Next.js: ${error.message}`);
	process.exit(1);
});

child.on('exit', (code) => {
	process.exit(code ?? 0);
});
