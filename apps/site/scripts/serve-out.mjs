import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_PORT = 3000;
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(projectRoot, 'out');

// Next does not read the CLI port from .env, so load it here before resolving PORT.
const envPath = path.join(projectRoot, '.env');
if (existsSync(envPath)) {
	// Existing process env variables take precedence over .env values.
	process.loadEnvFile(envPath);
}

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

const LEADING_SLASHES_PATTERN = /^\/+/;

const CONTENT_TYPES = {
	'.apk': 'application/vnd.android.package-archive',
	'.css': 'text/css; charset=utf-8',
	'.html': 'text/html; charset=utf-8',
	'.ico': 'image/x-icon',
	'.js': 'text/javascript; charset=utf-8',
	'.json': 'application/json; charset=utf-8',
	'.map': 'application/json; charset=utf-8',
	'.png': 'image/png',
	'.svg': 'image/svg+xml',
	'.txt': 'text/plain; charset=utf-8',
	'.webp': 'image/webp',
	'.woff2': 'font/woff2',
	'.xml': 'application/xml; charset=utf-8',
};

const SECURITY_HEADERS = {
	'Content-Security-Policy': "frame-ancestors 'none'",
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
};

/**
 * Resolves a URL pathname to a file inside `out/`, trying `.html` clean URLs
 * and directory indexes while rejecting traversal outside the export directory.
 */
function resolveFile(pathname) {
	let decoded;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return;
	}

	const relative = decoded.replace(LEADING_SLASHES_PATTERN, '');
	const base = path.resolve(outDir, relative);
	if (base !== outDir && !base.startsWith(`${outDir}${path.sep}`)) {
		return;
	}

	const candidates = [
		base,
		`${base}.html`,
		path.join(base, 'index.html'),
		path.join(base, 'index.htm'),
	];

	for (const candidate of candidates) {
		if (existsSync(candidate) && statSync(candidate).isFile()) {
			return candidate;
		}
	}
	return;
}

function sendFile(request, response, filePath, statusCode = 200) {
	const contentType =
		CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
	const isStaticAsset = filePath.includes(`${path.sep}_next${path.sep}static${path.sep}`);
	response.writeHead(statusCode, {
		...SECURITY_HEADERS,
		'Cache-Control': isStaticAsset
			? 'public, max-age=31536000, immutable'
			: 'public, max-age=0, must-revalidate',
		'Content-Type': contentType,
	});
	if (request.method === 'HEAD') {
		response.end();
		return;
	}
	createReadStream(filePath).pipe(response);
}

if (!existsSync(outDir)) {
	console.error('Static export not found. Run `pnpm --filter @vcm/site build` first.');
	process.exit(1);
}

let port;
try {
	port = resolvePort(process.env.PORT);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	process.exit(1);
}

const notFoundFile = path.join(outDir, '404.html');
const server = createServer((request, response) => {
	if (request.method !== 'GET' && request.method !== 'HEAD') {
		response.writeHead(405, { Allow: 'GET, HEAD', ...SECURITY_HEADERS });
		response.end();
		return;
	}

	let pathname = '/';
	try {
		pathname = new URL(request.url ?? '/', 'http://localhost').pathname;
	} catch {
		// Malformed request targets fall through to the not-found page.
	}

	const filePath = resolveFile(pathname);
	if (filePath) {
		sendFile(request, response, filePath);
		return;
	}

	if (existsSync(notFoundFile)) {
		sendFile(request, response, notFoundFile, 404);
		return;
	}

	response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...SECURITY_HEADERS });
	response.end('Not found');
});

server.listen(port, () => {
	console.log(`Serving apps/site static export at http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
	process.on(signal, () => {
		server.close(() => process.exit(0));
	});
}
