import Link from 'next/link';

export default function NotFound() {
	return (
		<section
			aria-labelledby="not-found-heading"
			className="mx-auto w-full max-w-[1384px] px-6 py-20 lg:px-10"
		>
			<div className="max-w-xl space-y-4">
				<p className="eyebrow">404</p>
				<h1
					id="not-found-heading"
					className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
				>
					Page not found
				</h1>
				<p className="text-sm leading-6 text-muted">
					The page you requested does not exist on this site.
				</p>
				<Link href="/" className="btn-primary">
					Back to home
				</Link>
			</div>
		</section>
	);
}
