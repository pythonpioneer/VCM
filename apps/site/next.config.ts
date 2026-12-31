import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
	poweredByHeader: false,
	reactStrictMode: true,
	// Cloudflare Workers static assets serves the exported files from `out/`.
	output: 'export',
	// Static export has no Next.js image optimizer; the site ships no raster images.
	images: {
		unoptimized: true,
	},
	// Keep repository agent instructions centralized at the monorepo root.
	agentRules: false,
	experimental: {
		agentUpgrade: false,
	},
};

export default nextConfig;
