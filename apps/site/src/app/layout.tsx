import type { Metadata, Viewport } from 'next';
import { Inter, Poppins } from 'next/font/google';
import type { ReactNode } from 'react';

import { SiteShell } from '@/components/site-shell';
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
	title: {
		default: 'VCM — Vehicle Custody Management',
		template: '%s | VCM',
	},
	description:
		'QR-verified vehicle custody, movement history, and lifecycle management for vehicle operations teams.',
};

export const viewport: Viewport = {
	themeColor: '#d23657',
	colorScheme: 'light',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
	return (
		<html lang="en" className={`${inter.variable} ${poppins.variable}`}>
			<body className="min-h-screen bg-surface text-ink antialiased">
				<SiteShell>{children}</SiteShell>
			</body>
		</html>
	);
}
