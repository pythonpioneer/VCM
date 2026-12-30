import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const srcRoot = fileURLToPath(new URL('./src', import.meta.url));
const testDatabaseUrl = 'postgresql://vcm:vcm@localhost:5432/vcm_test';

export default defineConfig({
	resolve: {
		// Mirror the package.json "imports" map and tsconfig "#/*" paths.
		alias: [{ find: /^#\//, replacement: `${srcRoot}/` }],
	},
	test: {
		environment: 'node',
		// Enforce the per-module/per-folder __tests__ layout.
		include: ['src/**/__tests__/**/*.test.ts'],
		env: {
			NODE_ENV: 'test',
			// biome-ignore lint/security/noSecrets: local test-only connection string for in-process tests.
			DATABASE_URL: testDatabaseUrl,
			REDIS_URL: 'redis://localhost:6379',
			// biome-ignore lint/security/noSecrets: test-only signing key for in-process auth tests.
			JWT_ACCESS_SECRET: 'test-only-jwt-access-secret-at-least-32-chars',
			// In-process tests run over plain HTTP; production sets this true.
			COOKIE_SECURE: 'false',
		},
		clearMocks: true,
		restoreMocks: true,
		coverage: {
			provider: 'v8',
			reporter: ['text', 'lcov'],
			include: ['src/**/*.ts'],
			exclude: [
				'src/**/__tests__/**',
				'src/**/*.test.ts',
				// Process entrypoints/hooks are not exercised via in-process tests.
				'src/server.ts',
				'src/lib/lifecycle/**',
				'src/lib/errors/fatal.ts',
			],
			thresholds: {
				lines: 90,
				functions: 90,
				branches: 90,
				statements: 90,
			},
		},
	},
});
