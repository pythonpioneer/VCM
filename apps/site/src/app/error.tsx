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
		<section role="alert" className="mx-auto w-full max-w-[1384px] px-6 py-20 lg:px-10">
			<div className="max-w-xl rounded-2xl border border-error/30 bg-[#fff5f5] p-6 sm:p-8">
				<h1 className="font-display text-xl font-semibold text-ink">
					Something went wrong
				</h1>
				<p className="mt-2 text-sm leading-6 text-muted">
					An unexpected error occurred while loading this page.
				</p>
				<button type="button" onClick={reset} className="btn-primary mt-5">
					Try again
				</button>
			</div>
		</section>
	);
}
