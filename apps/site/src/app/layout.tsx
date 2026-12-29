import type { Metadata, Viewport } from 'next';
import { Inter, Poppins } from 'next/font/google';
import type { ReactNode } from 'react';

import { SiteShell } from '@/components/site-shell';
import { siteConfig, siteDescription, siteName, siteTitle } from '@/lib/site-config';
import './globals.css';

const inter = Inter({
	subsets: ['latin'],
	variable: '--font-inter',
	display: 'swap',
});

const poppins = Poppins({
	subsets: ['latin'],
	weight: ['400', '500', '600', '700'],
	variable: '--font-poppins',
	display: 'swap',
});

export const metadata: Metadata = {
	metadataBase: new URL(siteConfig.siteUrl),
	title: {
		default: siteTitle,
		template: `%s | ${siteName}`,
	},
	description: siteDescription,
	applicationName: siteName,
	keywords: [
		'vehicle custody management',
		'vehicle lifecycle tracking',
		'QR vehicle tracking',
		'fleet custody',
		'inventory custody',
	],
	alternates: {
		canonical: '/',
	},
	openGraph: {
		type: 'website',
		url: '/',
		siteName,
		title: siteTitle,
		description: siteDescription,
		images: [
			{
				url: '/og-image.png',
				width: 1200,
				height: 630,
				alt: siteTitle,
			},
		],
	},
	twitter: {
		card: 'summary_large_image',
		title: siteTitle,
		description: siteDescription,
		images: ['/og-image.png'],
	},
	robots: {
		index: true,
		follow: true,
	},
};

export const viewport: Viewport = {
	themeColor: '#d23657',
};

// Applies the stored theme before hydration so a dark-mode visitor never sees a light flash.
const themeScript = `(() => { try { const stored = localStorage.getItem('vcm-theme'); const dark = stored === 'dark'; document.documentElement.classList.toggle('dark', dark); document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; } catch {} })();`;

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
	return (
		<html
			lang="en"
			suppressHydrationWarning
			className={`${inter.variable} ${poppins.variable}`}
		>
			<body className="min-h-screen bg-surface text-ink antialiased">
				{/* biome-ignore lint/security/noDangerouslySetInnerHtml: static theme bootstrap prevents flash before hydration */}
				<script dangerouslySetInnerHTML={{ __html: themeScript }} />
				<SiteShell>{children}</SiteShell>
			</body>
		</html>
	);
}
