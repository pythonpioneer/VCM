import Link from 'next/link';

import {
	AlertIcon,
	ArrowRightIcon,
	CameraIcon,
	CheckIcon,
	ClockIcon,
	HistoryIcon,
	MapPinIcon,
	QrIcon,
	RouteIcon,
	ScanIcon,
	ShieldIcon,
	UsersIcon,
} from '@/components/icons';
import { getArticles } from '@/content/articles';

const stats = [
	{ value: '1', label: 'active custodian per vehicle' },
	{ value: '10 min', label: 'window to accept custody' },
	{ value: '6', label: 'roles with explicit permissions' },
	{ value: '100%', label: 'state changes in transactions' },
] as const;

const capabilities = [
	{
		icon: QrIcon,
		title: 'QR-verified custody',
		description:
			'Every handoff starts and ends with a scan, recording the vehicle, handler, and transporter together.',
	},
	{
		icon: RouteIcon,
		title: 'Lifecycle visibility',
		description:
			'Track vehicles across procurement points, yards, warehouses, workshops, stores, and customer deliveries.',
	},
	{
		icon: HistoryIcon,
		title: 'Append-only history',
		description:
			'Completed, rejected, and cancelled transfers stay in movement history and are never overwritten.',
	},
	{
		icon: ShieldIcon,
		title: 'Transactional transfers',
		description:
			'Custody, location, lifecycle status, and history update in one database transaction.',
	},
	{
		icon: UsersIcon,
		title: 'Role-based access',
		description:
			'Backend-enforced permissions keep every action limited to authorized employees.',
	},
	{
		icon: CameraIcon,
		title: 'Movement photos',
		description:
			'Attach one photo per movement so teams have a visual record of vehicle condition.',
	},
] as const;

const workflowSteps = [
	{
		step: '01',
		title: 'Scan outward',
		description:
			'The current handler scans the vehicle QR and the receiving transporter QR to generate an outward request.',
	},
	{
		step: '02',
		title: 'Accept custody',
		description:
			'The transporter scans the vehicle QR within 10 minutes, moving custody to the runner or porter.',
	},
	{
		step: '03',
		title: 'Deliver',
		description:
			'On arrival, the transporter scans the destination handler QR to generate a delivery request.',
	},
	{
		step: '04',
		title: 'Confirm receipt',
		description:
			'The destination handler scans the vehicle QR. Custody, location, and movement history update together.',
	},
] as const;

const locations = [
	'Procurement point',
	'Yard',
	'Warehouse',
	'Workshop',
	'Store',
	'Customer',
] as const;

const roles = [
	['Admin', 'Oversees the system, employees, and locations.'],
	['Operations manager', 'Monitors transfers and resolves exceptions.'],
	['Warehouse employee', 'Records vehicle entry, exit, and yard movement.'],
	['Runner', 'Accepts custody for transport and delivers between locations.'],
	['Workshop employee', 'Receives vehicles for inspection or refurbishment.'],
	['Showroom employee', 'Handles store custody and customer handovers.'],
] as const;

const inScope = [
	'Employee authentication with stateless JWTs',
	'Role-based access control enforced by the API',
	'Vehicle registration with unique procurement IDs',
	'QR generation and scanning from procurement IDs',
	'Custody transfer with acceptance, rejection, and expiry',
	'Append-only movement and custody history',
	'One optional movement photo per transfer',
] as const;

const outOfScope = [
	'Payment processing',
	'Customer-facing marketplace',
	'GPS and background location tracking',
	'Offline-first synchronization',
	'Real vehicle valuation and insurance integrations',
	'AI assistant and autonomous actions',
] as const;

const faqs = [
	{
		question: 'Is VCM an official Vutto or Fitstok product?',
		answer: 'No. VCM is an independent MVP prototype. All employees, locations, registration numbers, and operational data used in demos are fictional.',
	},
	{
		question: 'Does the app work offline?',
		answer: 'No. Offline synchronization is intentionally out of scope. Custody transfers require server-side validation against the current custodian and vehicle state.',
	},
	{
		question: 'Does possessing a QR code grant access?',
		answer: 'No. QR codes carry opaque identifiers only. The backend checks authentication, permissions, and the vehicle record before any action is allowed.',
	},
	{
		question: 'What happens when a transfer is rejected or expires?',
		answer: 'Custody does not change. The rejected, cancelled, or expired request stays in history so teams can see why the vehicle stayed where it was.',
	},
] as const;

const dateFormatter = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'long',
	timeZone: 'UTC',
});

export default function HomePage() {
	const latestArticles = getArticles().slice(0, 2);

	return (
		<div>
			<section className="relative overflow-hidden border-b border-line bg-surface-tint">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute -top-32 -right-24 h-96 w-96 rounded-full bg-brand-tint blur-3xl"
				/>
				<div
					aria-hidden="true"
					className="pointer-events-none absolute -bottom-40 -left-24 h-80 w-80 rounded-full bg-[#d236571f] blur-3xl"
				/>
				<div className="relative mx-auto grid w-full max-w-[1384px] items-center gap-12 px-6 py-14 sm:py-20 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:px-10">
					<div>
						<p className="inline-flex items-center gap-2 rounded-full border border-brand/20 bg-surface px-3.5 py-1.5 text-xs font-semibold text-brand shadow-card">
							<QrIcon className="h-4 w-4" />
							QR-driven vehicle custody
						</p>
						<h1 className="mt-5 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:text-6xl">
							Every vehicle handoff,{' '}
							<span className="text-brand">accounted for.</span>
						</h1>
						<p className="mt-5 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
							VCM replaces spreadsheets, paper registers, and scattered messages with
							QR-driven custody transfers, clear lifecycle states, and a dependable
							movement history.
						</p>
						<div className="mt-8 flex flex-wrap gap-3">
							<Link href="/download" className="btn-primary">
								Download the mobile app
								<ArrowRightIcon className="h-4 w-4" />
							</Link>
							<Link href="/docs" className="btn-outline">
								Read the docs
							</Link>
						</div>
						<ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-ink-light">
							<li className="flex items-center gap-2">
								<ClockIcon className="h-4 w-4 text-brand" />
								10-minute acceptance window
							</li>
							<li className="flex items-center gap-2">
								<HistoryIcon className="h-4 w-4 text-brand" />
								Append-only history
							</li>
							<li className="flex items-center gap-2">
								<ShieldIcon className="h-4 w-4 text-brand" />
								Role-based permissions
							</li>
						</ul>
					</div>

					<div className="relative">
						<div
							aria-hidden="true"
							className="absolute inset-x-8 -top-6 bottom-6 rounded-[32px] bg-surface/60"
						/>
						<figure className="relative">
							<div className="card p-5 sm:p-6">
								<div className="flex items-center justify-between gap-3">
									<div className="flex items-center gap-3">
										<span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-tint text-brand">
											<QrIcon className="h-5 w-5" />
										</span>
										<div>
											<p className="text-sm font-semibold text-ink">
												Vehicle custody record
											</p>
											<p className="text-xs text-muted">
												Illustrative demo data
											</p>
										</div>
									</div>
									<span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-semibold text-ink">
										<span className="h-1.5 w-1.5 rounded-full bg-ink" />
										In custody
									</span>
								</div>

								<div className="mt-5 rounded-xl border border-line-soft bg-surface-soft p-4">
									<p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
										Procurement ID
									</p>
									<p className="mt-1 font-mono text-lg font-semibold tracking-tight text-ink">
										VCM-PROC-000482
									</p>
									<div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-light">
										<span>DL 01 AB 1234</span>
										<span className="inline-flex items-center gap-1.5">
											<MapPinIcon className="h-4 w-4 text-brand" />
											Warehouse – Gurugram
										</span>
									</div>
								</div>

								<div className="mt-4">
									<p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
										Movement timeline
									</p>
									<ol className="mt-3 space-y-3">
										<li className="flex gap-3">
											<span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
											<div>
												<p className="text-sm font-medium text-ink">
													Inward scan
												</p>
												<p className="text-xs text-muted">
													Warehouse – Gurugram · 10:42 AM
												</p>
											</div>
										</li>
										<li className="flex gap-3">
											<span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-line" />
											<div>
												<p className="text-sm font-medium text-ink">
													Custody accepted by runner
												</p>
												<p className="text-xs text-muted">
													Rohit S. · 09:16 AM · within 10 min
												</p>
											</div>
										</li>
										<li className="flex gap-3">
											<span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-line" />
											<div>
												<p className="text-sm font-medium text-ink">
													Outward scan
												</p>
												<p className="text-xs text-muted">
													Yard – Manesar · 09:15 AM
												</p>
											</div>
										</li>
									</ol>
								</div>

								<div className="mt-5 flex items-center gap-2.5 rounded-xl bg-brand-tint px-3.5 py-3 text-sm font-medium text-brand">
									<ScanIcon className="h-4 w-4 shrink-0" />
									Next: scan the vehicle QR to start an outward transfer
								</div>
							</div>
							<figcaption className="mt-3 px-2 text-xs text-muted">
								Illustrative custody record. Employee names, IDs, and locations are
								fictional.
							</figcaption>
						</figure>
					</div>
				</div>
			</section>

			<section aria-label="VCM at a glance" className="border-b border-line bg-surface">
				<div className="mx-auto grid w-full max-w-[1384px] grid-cols-2 gap-6 px-6 py-10 lg:grid-cols-4 lg:px-10">
					{stats.map((stat) => (
						<div key={stat.label}>
							<p className="font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
								{stat.value}
							</p>
							<p className="mt-1.5 text-sm leading-5 text-muted">{stat.label}</p>
						</div>
					))}
				</div>
			</section>

			<section aria-labelledby="capabilities-heading" className="bg-surface">
				<div className="mx-auto w-full max-w-[1384px] px-6 py-16 sm:py-20 lg:px-10">
					<div className="max-w-2xl">
						<p className="eyebrow">Capabilities</p>
						<h2
							id="capabilities-heading"
							className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							Built for real vehicle movement
						</h2>
						<p className="mt-4 text-base leading-7 text-muted">
							One place for who has custody, where the vehicle is, and how it got
							there — without hardcoding a single operational workflow.
						</p>
					</div>
					<div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
						{capabilities.map((capability) => {
							const CapabilityIcon = capability.icon;
							return (
								<article key={capability.title} className="card p-6">
									<span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-tint text-brand">
										<CapabilityIcon className="h-5 w-5" />
									</span>
									<h3 className="mt-4 font-display text-lg font-semibold text-ink">
										{capability.title}
									</h3>
									<p className="mt-2 text-sm leading-6 text-muted">
										{capability.description}
									</p>
								</article>
							);
						})}
					</div>
				</div>
			</section>

			<section
				aria-labelledby="workflow-heading"
				className="border-y border-line bg-surface-soft"
			>
				<div className="mx-auto w-full max-w-[1384px] px-6 py-16 sm:py-20 lg:px-10">
					<div className="max-w-2xl">
						<p className="eyebrow">Custody transfer</p>
						<h2
							id="workflow-heading"
							className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							How a handoff works
						</h2>
						<p className="mt-4 text-base leading-7 text-muted">
							A transfer is never a single tap. Both sides scan, the backend validates
							the current state, and custody moves only when the workflow is complete.
						</p>
					</div>
					<ol className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
						{workflowSteps.map((item) => (
							<li key={item.step} className="card p-6">
								<p className="inline-flex rounded-full bg-brand-tint px-2.5 py-1 font-mono text-xs font-semibold text-brand">
									{item.step}
								</p>
								<h3 className="mt-4 font-display text-lg font-semibold text-ink">
									{item.title}
								</h3>
								<p className="mt-2 text-sm leading-6 text-muted">
									{item.description}
								</p>
							</li>
						))}
					</ol>
					<div className="mt-6 flex flex-col gap-3 rounded-2xl border border-warning-border bg-warning-bg p-5 text-warning-text sm:flex-row sm:items-start">
						<AlertIcon className="mt-0.5 h-5 w-5 shrink-0" />
						<p className="text-sm leading-6">
							<strong className="font-semibold">Custody is protected.</strong> A
							rejected, cancelled, or expired transfer never changes the
							vehicle&apos;s custodian or location. The request and its outcome stay
							in history for review.
						</p>
					</div>
				</div>
			</section>

			<section aria-labelledby="locations-heading" className="bg-surface">
				<div className="mx-auto grid w-full max-w-[1384px] gap-6 px-6 py-16 sm:py-20 lg:grid-cols-2 lg:px-10">
					<div className="card p-7 sm:p-8">
						<p className="eyebrow">Locations</p>
						<h2
							id="locations-heading"
							className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
						>
							Configurable operational points
						</h2>
						<p className="mt-3 text-sm leading-6 text-muted">
							Locations are database-backed domain records, not hardcoded strings. A
							vehicle can be in custody at any configured location, with a runner or
							porter carrying it between them.
						</p>
						<ul className="mt-6 flex flex-wrap gap-2">
							{locations.map((location) => (
								<li
									key={location}
									className="rounded-full bg-tertiary px-3.5 py-1.5 text-sm font-medium text-ink-light"
								>
									{location}
								</li>
							))}
						</ul>
					</div>

					<div className="card p-7 sm:p-8">
						<p className="eyebrow">People</p>
						<h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
							Roles with clear responsibilities
						</h2>
						<ul className="mt-6 divide-y divide-line-soft">
							{roles.map(([role, responsibility]) => (
								<li
									key={role}
									className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
								>
									<span className="text-sm font-semibold text-ink">{role}</span>
									<span className="text-sm leading-6 text-muted sm:text-right">
										{responsibility}
									</span>
								</li>
							))}
						</ul>
					</div>
				</div>
			</section>

			<section aria-labelledby="scope-heading" className="border-y border-line bg-surface">
				<div className="mx-auto w-full max-w-[1384px] px-6 py-16 sm:py-20 lg:px-10">
					<div className="max-w-2xl">
						<p className="eyebrow">MVP scope</p>
						<h2
							id="scope-heading"
							className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							Focused on a reliable end-to-end workflow
						</h2>
						<p className="mt-4 text-base leading-7 text-muted">
							The MVP prioritizes one complete custody workflow over a wide set of
							incomplete features.
						</p>
					</div>
					<div className="mt-10 grid gap-6 lg:grid-cols-2">
						<div className="card p-7 sm:p-8">
							<h3 className="font-display text-lg font-semibold text-ink">
								In scope
							</h3>
							<ul className="mt-4 space-y-3">
								{inScope.map((item) => (
									<li key={item} className="flex items-start gap-3 text-sm">
										<span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint text-ink">
											<CheckIcon className="h-3.5 w-3.5" />
										</span>
										<span className="leading-6 text-ink-light">{item}</span>
									</li>
								))}
							</ul>
						</div>
						<div className="rounded-2xl border border-line-soft bg-surface-soft p-7 sm:p-8">
							<h3 className="font-display text-lg font-semibold text-ink">
								Deliberately out of scope
							</h3>
							<ul className="mt-4 space-y-3">
								{outOfScope.map((item) => (
									<li key={item} className="flex items-start gap-3 text-sm">
										<span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted" />
										<span className="leading-6 text-muted">{item}</span>
									</li>
								))}
							</ul>
							<p className="mt-6 rounded-xl bg-surface px-4 py-3 text-xs leading-5 text-muted">
								Excluded on purpose so the core custody invariant stays simple to
								reason about, test, and operate.
							</p>
						</div>
					</div>
				</div>
			</section>

			<section aria-labelledby="articles-heading" className="bg-surface">
				<div className="mx-auto w-full max-w-[1384px] px-6 py-16 sm:py-20 lg:px-10">
					<div className="flex flex-wrap items-end justify-between gap-4">
						<div className="max-w-xl">
							<p className="eyebrow">Field notes</p>
							<h2
								id="articles-heading"
								className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
							>
								Notes from the field
							</h2>
							<p className="mt-3 text-base leading-7 text-muted">
								Short reads on custody design, QR operations, and building
								trustworthy movement history.
							</p>
						</div>
						<Link
							href="/articles"
							className="inline-flex items-center gap-2 rounded-full text-sm font-semibold text-link transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
						>
							Browse all articles
							<ArrowRightIcon className="h-4 w-4" />
						</Link>
					</div>
					<div className="mt-8 grid gap-5 md:grid-cols-2">
						{latestArticles.map((article) => (
							<article key={article.slug} className="card flex flex-col p-6 sm:p-7">
								<div className="flex flex-wrap items-center gap-3 text-xs text-muted">
									<span className="rounded-full bg-brand-tint px-2.5 py-1 font-semibold text-brand">
										{article.section}
									</span>
									<time dateTime={article.publishedAt}>
										{dateFormatter.format(new Date(article.publishedAt))}
									</time>
									<span>{article.readingMinutes} min read</span>
								</div>
								<h3 className="mt-4 font-display text-xl font-semibold leading-snug text-ink">
									<Link
										href={`/articles/${article.slug}`}
										className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
									>
										{article.title}
									</Link>
								</h3>
								<p className="mt-3 text-sm leading-6 text-muted">
									{article.summary}
								</p>
								<Link
									href={`/articles/${article.slug}`}
									className="mt-5 inline-flex items-center gap-2 self-start rounded-full text-sm font-semibold text-link transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
								>
									Read article
									<ArrowRightIcon className="h-4 w-4" />
								</Link>
							</article>
						))}
					</div>
				</div>
			</section>

			<section aria-labelledby="cta-heading" className="bg-surface">
				<div className="mx-auto w-full max-w-[1384px] px-6 pb-16 sm:pb-20 lg:px-10">
					<div className="relative overflow-hidden rounded-3xl bg-ink px-7 py-10 sm:px-12 sm:py-14">
						<div
							aria-hidden="true"
							className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-brand/30 blur-3xl"
						/>
						<div className="relative max-w-2xl">
							<h2
								id="cta-heading"
								className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl"
							>
								Replace manual handoffs with a verifiable chain of custody.
							</h2>
							<p className="mt-4 text-base leading-7 text-white/70">
								Install the mobile app for warehouse, workshop, and showroom teams,
								or read the documentation to see how transfers are validated end to
								end.
							</p>
							<div className="mt-8 flex flex-wrap gap-3">
								<Link
									href="/download"
									className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
								>
									Download for Android
									<ArrowRightIcon className="h-4 w-4" />
								</Link>
								<Link
									href="/docs"
									className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
								>
									Read the docs
								</Link>
							</div>
						</div>
					</div>
				</div>
			</section>

			<section
				aria-labelledby="about-heading"
				className="border-t border-line bg-surface-tint"
			>
				<div className="mx-auto grid w-full max-w-[1384px] gap-10 px-6 py-16 sm:py-20 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:px-10">
					<div>
						<p className="eyebrow">About this project</p>
						<h2
							id="about-heading"
							className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							An independent prototype for custody-first operations
						</h2>
						<p className="mt-4 text-sm leading-7 text-muted">
							VCM is a self-contained MVP built to demonstrate how QR scanning,
							explicit lifecycle states, and transactional transfers can replace
							manual tracking and unstructured operational messages.
						</p>
						<p className="mt-3 text-sm leading-7 text-muted">
							It is not an official Vutto or Fitstok Trading product. Every employee,
							location, registration number, and demonstration record is fictional.
						</p>
					</div>
					<div className="card p-6 sm:p-8">
						<h2 className="font-display text-lg font-semibold text-ink">
							Common questions
						</h2>
						<div className="mt-2 divide-y divide-line-soft">
							{faqs.map((faq) => (
								<details key={faq.question} className="group py-4">
									<summary className="cursor-pointer list-none rounded-sm pr-6 text-sm font-semibold text-ink marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
										{faq.question}
									</summary>
									<p className="mt-2 text-sm leading-6 text-muted">
										{faq.answer}
									</p>
								</details>
							))}
						</div>
					</div>
				</div>
			</section>
		</div>
	);
}
