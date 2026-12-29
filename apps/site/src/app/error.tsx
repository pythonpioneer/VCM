'use client';

import { useEffect } from 'react';

export default function GlobalError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error('Site route error', { digest: error.digest });
	}, [error]);

	return (
		<section role="alert" className="page-container py-24 sm:py-32">
			<div className="max-w-xl rounded-[20px] border border-error/30 bg-surface p-8">
				<h1 className="font-display text-2xl font-semibold text-ink">
					Something went wrong
				</h1>
				<p className="mt-3 text-base leading-7 text-muted">
					An unexpected error occurred while loading this page.
				</p>
				<button type="button" onClick={reset} className="btn-primary mt-6">
					Try again
				</button>
			</div>
		</section>
	);
}
