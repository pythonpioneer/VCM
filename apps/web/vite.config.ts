import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [react(), tailwindcss()],
	resolve: {
		// Resolve the `@/*` alias from tsconfig.json without an extra plugin.
		tsconfigPaths: true,
	},
	server: {
		port: 3000,
	},
	preview: {
		port: 3000,
	},
});
