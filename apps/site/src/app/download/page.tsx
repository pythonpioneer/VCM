import type { Metadata } from 'next';

import { DownloadIcon } from '@/components/icons';
import { formatFileSize, getMobileDownload } from '@/lib/downloads';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
	title: 'Download',
	description: 'Download the VCM mobile app for Android.',
};

export default async function DownloadPage() {
	const download = await getMobileDownload();

	return (
		<div className="mx-auto w-full max-w-[1384px] space-y-10 px-6 py-12 sm:py-16 lg:px-10">
			<header className="max-w-3xl">
				<p className="eyebrow">Mobile app</p>
				<h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
					Download VCM for Android
				</h1>
				<p className="mt-4 text-base leading-7 text-muted">
					The VCM mobile app is built with React Native and Expo. It is used by warehouse,
					workshop, showroom, and transport teams to scan vehicle QR codes and complete
					custody transfers.
				</p>
			</header>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<section aria-labelledby="android-download-heading" className="card p-6 sm:p-8">
					<h2
						id="android-download-heading"
						className="font-display text-lg font-semibold text-ink"
					>
						Android build
					</h2>

					{download ? (
						<div className="mt-4">
							<p className="text-sm leading-6 text-muted">
								Download the installer package to your Android device and open it to
								install the app. You may need to allow installation from your
								browser.
							</p>
							<a
								href={download.href}
								download={
									download.source === 'local' ? 'vcm-mobile.apk' : undefined
								}
								className="btn-primary mt-6"
							>
								<DownloadIcon className="h-4 w-4" />
								Download APK
							</a>
							{download.sizeBytes === undefined ? undefined : (
								<p className="mt-3 text-xs text-muted">
									File size: {formatFileSize(download.sizeBytes)}
								</p>
							)}
						</div>
					) : (
						<div
							role="status"
							className="mt-4 rounded-xl border border-warning-border bg-warning-bg p-4 text-warning-text"
						>
							<p className="text-sm font-semibold">
								The Android build is not available right now.
							</p>
							<p className="mt-1 text-sm leading-6">
								Check back soon, or explore the documentation to learn how the
								mobile workflow works.
							</p>
						</div>
					)}
				</section>

				<section aria-labelledby="requirements-heading" className="card p-6 sm:p-8">
					<h2
						id="requirements-heading"
						className="font-display text-lg font-semibold text-ink"
					>
						Before you install
					</h2>
					<ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted marker:text-brand">
						<li>An Android device with camera access for QR scanning.</li>
						<li>An employee account provided by your operations administrator.</li>
						<li>Network access to your organization&apos;s VCM server.</li>
					</ul>
				</section>
			</div>

			<section aria-labelledby="source-heading" className="card p-6 sm:p-8">
				<h2 id="source-heading" className="font-display text-lg font-semibold text-ink">
					Running the app from source
				</h2>
				<p className="mt-2 text-sm leading-6 text-muted">
					Developers can start the Expo app from the repository after installing
					dependencies.
				</p>
				<pre className="mt-4 overflow-x-auto rounded-xl border border-line-soft bg-surface-soft p-4 text-xs leading-6 text-ink-light">
					<code>{`pnpm install\npnpm --filter @vcm/mobile start`}</code>
				</pre>
			</section>
		</div>
	);
}
