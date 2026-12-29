import Link from 'next/link';

export default function NotFound() {
	return (
		<section aria-labelledby="not-found-heading" className="page-container py-24 sm:py-32">
			<div className="max-w-xl space-y-5">
				<p className="eyebrow">404</p>
				<h1
					id="not-found-heading"
					className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl"
				>
					Page not found
				</h1>
				<p className="text-base leading-8 text-muted">
					The page you requested does not exist on this site.
				</p>
				<Link href="/" className="btn-primary">
					Back to home
				</Link>
			</div>
		</section>
	);
}
