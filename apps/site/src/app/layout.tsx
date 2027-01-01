import type { Metadata, Viewport } from 'next';
import { Inter, Poppins } from 'next/font/google';
import type { ReactNode } from 'react';

import { SiteShell } from '@/components/site-shell';
import { UmamiAnalytics } from '@/components/umami-analytics';
import { siteConfig, siteDescription, siteName, siteTitle } from '@/lib/site-config';
import './globals.css';

const inter = Inter({
	subsets: ['latin'],
	variable: '--font-inter',
	display: 'swap',
});

// Display headings and the wordmark only use semibold and bold; loading intermediate weights wastes font bytes.
const poppins = Poppins({
	subsets: ['latin'],
	weight: ['600', '700'],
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
		'vehicle handover system',
		'vehicle custody architecture',
	],
	openGraph: {
		type: 'website',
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

// Applies the stored or system theme before hydration so dark-mode visitors never see a light flash.
const themeScript = `(() => { let dark = false; try { const stored = localStorage.getItem('vcm-theme'); dark = stored === 'dark' || (stored !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch {} document.documentElement.classList.toggle('dark', dark); document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; })();`;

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
				<UmamiAnalytics />
			</body>
		</html>
	);
}
