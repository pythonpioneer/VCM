import type { Metadata } from 'next';
import Link from 'next/link';

import { ExternalLink } from '@/components/external-link';
import { CodeIcon, DownloadIcon } from '@/components/icons';
import { formatFileSize, getMobileDownload } from '@/lib/downloads';
import { buildPageMetadata } from '@/lib/metadata';
import { siteConfig } from '@/lib/site-config';

export const metadata: Metadata = buildPageMetadata({
	title: 'Get the app',
	description: 'Open the VCM web app, download the Android build, or explore the API reference.',
	path: '/download',
});

export default async function DownloadPage() {
	const download = await getMobileDownload();

	return (
		<div className="page-container py-16 sm:py-24">
			<header className="max-w-2xl">
				<p className="eyebrow">Try VCM</p>
				<h1 className="mt-4 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
					Use VCM on the web or Android
				</h1>
				<p className="mt-6 text-base leading-8 text-muted">
					The web and mobile clients share the same API and the same custody rules. Use
					the web app for administration and operations, or install the Android build for
					scanning vehicles and handing over custody in the yard.
				</p>
			</header>

			<div className="mt-14 grid gap-7 lg:grid-cols-2">
				<section aria-labelledby="web-app-heading" className="card flex flex-col p-8">
					<p className="eyebrow">Web app</p>
					<h2
						id="web-app-heading"
						className="mt-4 font-display text-2xl font-semibold text-ink"
					>
						Open in your browser
					</h2>
					<p className="mt-4 flex-1 text-sm leading-7 text-muted">
						Inventory views, employee and location management, custody dispatch and
						receipt, QR generation, and vehicle history are available in the responsive
						web app.
					</p>
					<div className="mt-7">
						<ExternalLink href={siteConfig.webAppUrl} className="btn-primary">
							Launch the web app
						</ExternalLink>
					</div>
					<p className="mt-4 text-xs leading-5 text-muted">
						This site links to{' '}
						<span className="font-mono break-all">{siteConfig.webAppUrl}</span>
					</p>
				</section>

				<section aria-labelledby="android-heading" className="card flex flex-col p-8">
					<p className="eyebrow">Android</p>
					<h2
						id="android-heading"
						className="mt-4 font-display text-2xl font-semibold text-ink"
					>
						Install the mobile app
					</h2>
					<p className="mt-4 text-sm leading-7 text-muted">
						Built with React Native and Expo for warehouse, workshop, showroom, and
						transport teams. It needs camera access for QR scanning and an employee
						account from your administrator.
					</p>

					<div className="mt-7 flex-1">
						{download ? (
							<div>
								<a
									href={download.href}
									download={
										download.source === 'local' ? 'vcm-mobile.apk' : undefined
									}
									className="btn-primary"
								>
									<DownloadIcon className="h-4 w-4" />
									Download APK
								</a>
								{download.sizeBytes === undefined ? undefined : (
									<p className="mt-3 text-xs text-muted">
										File size: {formatFileSize(download.sizeBytes)}
									</p>
								)}
								<p className="mt-4 text-xs leading-5 text-muted">
									Open the downloaded file on an Android device and allow
									installation from your browser when prompted.
								</p>
							</div>
						) : (
							<div
								role="status"
								className="rounded-2xl border border-warning-border bg-warning-bg p-5 text-warning-text"
							>
								<p className="text-sm font-semibold">
									The Android build is not available right now.
								</p>
								<p className="mt-1.5 text-sm leading-6">
									The APK will appear here once a build is published, or the web
									app is available in the meantime.
								</p>
							</div>
						)}
					</div>
				</section>
			</div>

			<section
				aria-labelledby="api-heading"
				className="mt-7 rounded-[20px] border border-line bg-surface-soft p-8 sm:p-10"
			>
				<div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
					<div className="max-w-2xl">
						<p className="eyebrow">API documentation</p>
						<h2
							id="api-heading"
							className="mt-4 font-display text-2xl font-semibold text-ink"
						>
							Explore the backend contract
						</h2>
						<p className="mt-4 text-sm leading-7 text-muted">
							Authentication, employees, vehicles, locations, QR payloads, custody
							handovers, and vehicle history are documented with the Fastify API. The
							interactive reference is generated directly from the route schemas.
						</p>
						<p className="mt-3 text-xs leading-5 text-muted">
							This site links to{' '}
							<span className="font-mono break-all">{siteConfig.apiDocsUrl}</span>
						</p>
					</div>
					<ExternalLink href={siteConfig.apiDocsUrl} className="btn-secondary self-start">
						<CodeIcon className="h-4 w-4" />
						Open API docs
					</ExternalLink>
				</div>
			</section>

			<section aria-labelledby="source-heading" className="mt-7 card p-8 sm:p-10">
				<h2 id="source-heading" className="font-display text-2xl font-semibold text-ink">
					Run the site locally
				</h2>
				<p className="mt-3 text-sm leading-7 text-muted">
					The public site is a static Next.js export. The API, web app, and mobile client
					live alongside it in the same workspace.
				</p>
				<pre className="mt-6 overflow-x-auto rounded-2xl border border-line-soft bg-surface-soft p-5 text-xs leading-6 text-ink-light">
					<code>{`pnpm install
pnpm --filter @vcm/site dev
pnpm --filter @vcm/site build`}</code>
				</pre>
				<div className="mt-6 flex flex-wrap gap-3">
					<Link href="/articles" className="btn-outline">
						Read engineering notes
					</Link>
					<ExternalLink href={siteConfig.webAppUrl} className="btn-link self-center">
						Open the web app
					</ExternalLink>
				</div>
			</section>
		</div>
	);
}
