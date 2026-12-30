import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { resolveApiProxyTarget } from './src/config/api-proxy-target.ts';

const DEFAULT_PORT = 3001;
const API_PREFIX = /^\/api/;

/**
 * Vite does not validate the port it reads from the environment, so reject bad
 * values early instead of falling back to a different port silently.
 */
function resolvePort(raw: string | undefined): number {
	const value = raw?.trim();
	if (!value) {
		return DEFAULT_PORT;
	}

	const port = Number(value);
	if (!Number.isInteger(port) || port < 1 || port > 65_535) {
		throw new Error(
			`Invalid PORT "${raw}" in apps/web/.env; expected an integer between 1 and 65535.`,
		);
	}

	return port;
}

export default defineConfig(({ command, mode }) => {
	// The empty prefix also exposes server-side config variables such as PORT.
	// loadEnv only reads .env files here; VITE_* values remain the client contract.
	const env = loadEnv(mode, process.cwd(), '');

	// Same-origin `/api` calls avoid browser CORS in development while keeping
	// production free to use an absolute VITE_API_URL or a reverse proxy. The
	// proxy target is only needed by dev/preview, not by production builds.
	const apiProxy =
		command === 'serve'
			? {
					'/api': {
						target: resolveApiProxyTarget(
							process.env.API_PROXY_TARGET?.trim() || env.API_PROXY_TARGET?.trim(),
						),
						changeOrigin: true,
						rewrite: (path: string) => path.replace(API_PREFIX, ''),
					},
				}
			: undefined;

	return {
		plugins: [react(), tailwindcss()],
		resolve: {
			// Resolve the `@/*` alias from tsconfig.json without an extra plugin.
			tsconfigPaths: true,
		},
		server: {
			port: resolvePort(process.env.PORT ?? env.PORT),
			strictPort: true,
			...(apiProxy ? { proxy: apiProxy } : {}),
		},
		preview: {
			port: resolvePort(process.env.PORT ?? env.PORT),
			strictPort: true,
			...(apiProxy ? { proxy: apiProxy } : {}),
		},
	};
});
