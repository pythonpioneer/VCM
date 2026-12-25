import type { NextConfig } from 'next';

const securityHeaders = [
	{ key: 'X-Content-Type-Options', value: 'nosniff' },
	{ key: 'X-Frame-Options', value: 'DENY' },
	{ key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
	{ key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
	{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

if (process.env.NODE_ENV === 'production') {
	// HSTS is intentionally production-only so local HTTP development is unaffected.
	securityHeaders.push({
		key: 'Strict-Transport-Security',
		value: 'max-age=63072000; includeSubDomains',
	});
}

const nextConfig: NextConfig = {
	poweredByHeader: false,
	reactStrictMode: true,
	// Keep repository agent instructions centralized at the monorepo root.
	agentRules: false,
	experimental: {
		agentUpgrade: false,
	},
	async headers() {
		return [
			{
				source: '/(.*)',
				headers: securityHeaders,
			},
		];
	},
};

export default nextConfig;
