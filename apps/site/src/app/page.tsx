import type { Metadata } from 'next';
import Link from 'next/link';

import { ExternalLink } from '@/components/external-link';
import {
	ArrowRightIcon,
	CheckIcon,
	ClockIcon,
	CodeIcon,
	DatabaseIcon,
	HistoryIcon,
	MapPinIcon,
	QrIcon,
	RouteIcon,
	ScanIcon,
	ServerIcon,
	ShieldIcon,
} from '@/components/icons';
import { getArticles } from '@/content/articles';
import { formatDate } from '@/lib/format-date';
import { siteConfig, siteDescription, siteName } from '@/lib/site-config';

export const metadata: Metadata = {
	alternates: {
		canonical: '/',
	},
};

const pillars = [
	{
		icon: ServerIcon,
		title: 'The server is the authority',
		description:
			'Every scan becomes an authenticated API request. The backend resolves the vehicle, checks the employee and current state, and only then allows a transition.',
	},
	{
		icon: DatabaseIcon,
		title: 'Custody changes in one transaction',
		description:
			'Custodian, location, lifecycle status, and history commit together. A failure rolls all of them back, so the record never drifts from reality.',
	},
	{
		icon: HistoryIcon,
		title: 'Nothing is overwritten',
		description:
			'Completed movements, status changes, and handover attempts are append-only. You can always reconstruct how a vehicle reached its current state.',
	},
] as const;

const workflowSteps = [
	{
		step: '01',
		title: 'Dispatch outward',
		description:
			'A handler at the current location scans the vehicle QR, picks a destination, and chooses either an in-house runner or a logistics service.',
	},
	{
		step: '02',
		title: 'Take custody',
		description:
			'The runner scans the vehicle QR within 10 minutes to pick it up. A logistics-service move skips the pickup and marks the vehicle in transit immediately.',
	},
	{
		step: '03',
		title: 'Deliver',
		description:
			'The runner scans the assigned destination QR on arrival. For logistics, the destination staff scan the vehicle QR directly.',
	},
	{
		step: '04',
		title: 'Accept receipt',
		description:
			'Destination staff scan the vehicle QR to accept. Custody, location, status, and the movement timeline update in a single transaction.',
	},
] as const;

const transportModes = [
	{
		name: 'Runner',
		tag: 'Employee custody',
		description: 'Custody passes to a named runner and travels with them to the destination.',
		points: [
			'Dispatch waits for the runner to scan the vehicle QR within 10 minutes.',
			'A runner can hold only one vehicle and one live pending handover at a time.',
			'The runner must scan the exact destination chosen at dispatch.',
		],
	},
	{
		name: 'Logistics service',
		tag: 'Location to location',
		description:
			'An external logistics vehicle moves the bike while the system tracks it in transit.',
		points: [
			'Records the logistics vehicle number on the handover and movement history.',
			'Marks the vehicle in transit at dispatch with no acceptance timer.',
			'Destination staff close the handover by scanning the vehicle QR on arrival.',
		],
	},
] as const;

const decisions = [
	{
		icon: ShieldIcon,
		title: 'Custody as a database invariant',
		description:
			'Check constraints and partial unique indexes back up service validation, so one vehicle never has two custodians or two pending handovers.',
		slug: 'one-vehicle-one-custodian',
		linkLabel: 'Read the custody invariant note',
	},
	{
		icon: QrIcon,
		title: 'QR proves participation, not permission',
		description:
			'Codes carry opaque entity UUIDs only. Authentication, role permissions, and location scope are always enforced by the API.',
		slug: 'qr-proves-participation-not-permission',
		linkLabel: 'Read the QR security note',
	},
	{
		icon: HistoryIcon,
		title: 'Append-only movement history',
		description:
			'Current state and history live in separate tables. Movements and status changes are immutable snapshots written with the state change.',
		slug: 'append-only-movement-history',
		linkLabel: 'Read the history design note',
	},
	{
		icon: ClockIcon,
		title: 'Short-lived transfer reservations',
		description:
			'Pending runner handovers expire after 10 minutes on the server. Logistics handovers stay open until the destination accepts.',
		slug: 'ten-minute-acceptance-window',
		linkLabel: 'Read the expiry window note',
	},
] as const;

const faqs = [
	{
		question: 'Is VCM an official Vutto or Fitstok product?',
		answer: 'No. VCM is an independent MVP prototype built for demonstration. Every employee, location, registration number, and operational record shown is fictional.',
	},
	{
		question: 'Does possessing a QR code grant access?',
		answer: 'No. QR codes contain opaque identifiers only. The backend checks the signed-in employee, role permissions, location scope, and the vehicle state before any action is allowed.',
	},
	{
		question: 'What happens when a runner does not scan in time?',
		answer: 'The pending request is marked expired on the server and custody does not change. The attempt stays in handover history so the vehicle timeline remains complete.',
	},
	{
		question: 'Does the app work offline?',
		answer: 'No. Offline synchronisation is intentionally out of scope. Every custody change requires server-side validation against the current vehicle state.',
	},
] as const;

const jsonLd = {
	'@context': 'https://schema.org',
	'@type': 'WebSite',
	name: siteName,
	url: siteConfig.siteUrl,
	description: siteDescription,
};

export default function HomePage() {
	const latestArticles = getArticles().slice(0, 3);

	return (
		<div>
			<script
				type="application/ld+json"
				// biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD generated from build-time constants
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>

			<section className="relative overflow-hidden border-b border-line">
				<div
					aria-hidden="true"
					className="pointer-events-none absolute -top-40 -right-32 h-[28rem] w-[28rem] rounded-full bg-brand-tint blur-3xl"
				/>
				<div
					aria-hidden="true"
					className="pointer-events-none absolute -bottom-48 -left-32 h-96 w-96 rounded-full bg-brand-tint blur-3xl"
				/>
				<div className="page-container relative grid items-center gap-14 py-16 sm:py-24 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-20">
					<div>
						<p className="inline-flex items-center gap-2 rounded-full border border-brand/15 bg-surface px-3.5 py-1.5 text-xs font-semibold text-brand shadow-card">
							<ScanIcon className="h-4 w-4" />
							QR-verified vehicle custody
						</p>
						<h1 className="mt-6 font-display text-4xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
							Every vehicle handoff,{' '}
							<span className="text-brand">accounted for.</span>
						</h1>
						<p className="mt-6 max-w-xl text-base leading-8 text-muted sm:text-lg">
							VCM keeps vehicle custody, location, and lifecycle status on the server.
							A handoff is only complete when both sides scan and the backend
							validates the transition against the current state.
						</p>
						<div className="mt-9 flex flex-wrap items-center gap-3">
							<ExternalLink href={siteConfig.webAppUrl} className="btn-primary">
								Try the web app
							</ExternalLink>
							<Link href="/download" className="btn-outline">
								Download for Android
								<ArrowRightIcon className="h-4 w-4" />
							</Link>
						</div>
						<div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted">
							<ExternalLink
								href={siteConfig.apiDocsUrl}
								className="btn-link inline-flex items-center gap-1.5"
							>
								Read the API reference
							</ExternalLink>
							<Link href="/articles" className="btn-link">
								Read the engineering notes
								<ArrowRightIcon className="h-4 w-4" />
							</Link>
						</div>
						<ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 text-sm text-ink-light">
							<li className="flex items-center gap-2">
								<CheckIcon className="h-4 w-4 text-brand" />
								Server-side custody
							</li>
							<li className="flex items-center gap-2">
								<CheckIcon className="h-4 w-4 text-brand" />
								Transactional transfers
							</li>
							<li className="flex items-center gap-2">
								<CheckIcon className="h-4 w-4 text-brand" />
								Role-based access
							</li>
						</ul>
					</div>

					<figure className="relative">
						<div
							aria-hidden="true"
							className="absolute -inset-3 -z-10 rounded-[28px] bg-gradient-to-br from-brand-tint via-surface-tint to-transparent blur-xl"
						/>
						<div className="card p-6 sm:p-7">
							<div className="flex items-start justify-between gap-4">
								<div className="flex items-center gap-3">
									<span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-tint text-brand">
										<QrIcon className="h-5 w-5" />
									</span>
									<div>
										<p className="text-sm font-semibold text-ink">
											Vehicle custody record
										</p>
										<p className="text-xs text-muted">Illustrative demo data</p>
									</div>
								</div>
								<span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-semibold text-ink">
									<span className="h-1.5 w-1.5 rounded-full bg-ink" />
									In custody
								</span>
							</div>

							<div className="mt-6 rounded-2xl border border-line-soft bg-surface-soft p-5">
								<p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
									Procurement ID
								</p>
								<p className="mt-1 font-mono text-xl font-semibold tracking-tight text-ink">
									VCM-PROC-000482
								</p>
								<div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-ink-light">
									<span>DL 01 AB 1234</span>
									<span className="inline-flex items-center gap-1.5">
										<MapPinIcon className="h-4 w-4 text-brand" />
										Warehouse – Gurugram
									</span>
								</div>
							</div>

							<div className="mt-6">
								<p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
									Movement timeline
								</p>
								<ol className="mt-4 space-y-4">
									<li className="flex gap-3">
										<span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" />
										<div>
											<p className="text-sm font-medium text-ink">
												Custody accepted by destination
											</p>
											<p className="mt-0.5 text-xs text-muted">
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
											<p className="mt-0.5 text-xs text-muted">
												Rohit S. · 10:18 AM · within 10 min
											</p>
										</div>
									</li>
									<li className="flex gap-3">
										<span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-line" />
										<div>
											<p className="text-sm font-medium text-ink">
												Outward scan at yard
											</p>
											<p className="mt-0.5 text-xs text-muted">
												Yard – Manesar · 10:05 AM
											</p>
										</div>
									</li>
								</ol>
							</div>

							<div className="mt-6 flex items-start gap-2.5 rounded-xl bg-brand-tint px-4 py-3 text-sm font-medium text-brand">
								<RouteIcon className="mt-0.5 h-4 w-4 shrink-0" />
								The record updates only after the scan is validated on the server.
							</div>
						</div>
						<figcaption className="mt-4 px-1 text-xs leading-5 text-muted">
							Illustrative custody record. Employee names, IDs, and locations are
							fictional.
						</figcaption>
					</figure>
				</div>
			</section>

			<section
				aria-labelledby="pillars-heading"
				className="border-b border-line bg-surface-soft"
			>
				<div className="page-container section-pad">
					<div className="max-w-2xl">
						<p className="eyebrow">Why server-side custody</p>
						<h2
							id="pillars-heading"
							className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							One vehicle. One custodian. One source of truth.
						</h2>
						<p className="mt-5 text-base leading-8 text-muted">
							Spreadsheets and chat messages make custody a matter of memory. I
							designed VCM so a vehicle&apos;s location and holder are always derived
							from validated, recorded events.
						</p>
					</div>

					<div className="mt-14 grid gap-7 md:grid-cols-3">
						{pillars.map((pillar) => {
							const PillarIcon = pillar.icon;
							return (
								<article key={pillar.title} className="card p-8">
									<span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-tint text-brand">
										<PillarIcon className="h-5 w-5" />
									</span>
									<h3 className="mt-6 font-display text-lg font-semibold text-ink">
										{pillar.title}
									</h3>
									<p className="mt-3 text-sm leading-7 text-muted">
										{pillar.description}
									</p>
								</article>
							);
						})}
					</div>
				</div>
			</section>

			<section aria-labelledby="workflow-heading" className="bg-surface">
				<div className="page-container section-pad">
					<div className="max-w-2xl">
						<p className="eyebrow">Custody transfer</p>
						<h2
							id="workflow-heading"
							className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							How a handoff works
						</h2>
						<p className="mt-5 text-base leading-8 text-muted">
							A transfer is never a single tap. The current handler dispatches, the
							recipient accepts, and the backend verifies every step before custody
							moves.
						</p>
					</div>

					<ol className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
						{workflowSteps.map((item) => (
							<li key={item.step} className="card p-7">
								<p className="inline-flex rounded-full bg-brand-tint px-3 py-1 font-mono text-xs font-semibold text-brand">
									{item.step}
								</p>
								<h3 className="mt-5 font-display text-lg font-semibold text-ink">
									{item.title}
								</h3>
								<p className="mt-3 text-sm leading-7 text-muted">
									{item.description}
								</p>
							</li>
						))}
					</ol>

					<div className="mt-16 grid gap-7 lg:grid-cols-2">
						{transportModes.map((mode) => (
							<article
								key={mode.name}
								className="rounded-[20px] border border-line bg-surface-soft p-8"
							>
								<div className="flex flex-wrap items-center gap-3">
									<h3 className="font-display text-xl font-semibold text-ink">
										{mode.name}
									</h3>
									<span className="rounded-full bg-surface px-3 py-1 text-xs font-semibold text-brand">
										{mode.tag}
									</span>
								</div>
								<p className="mt-3 text-sm leading-7 text-muted">
									{mode.description}
								</p>
								<ul className="mt-6 space-y-3.5">
									{mode.points.map((point) => (
										<li
											key={point}
											className="flex items-start gap-3 text-sm leading-6 text-ink-light"
										>
											<span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mint text-ink">
												<CheckIcon className="h-3.5 w-3.5" />
											</span>
											{point}
										</li>
									))}
								</ul>
							</article>
						))}
					</div>
				</div>
			</section>

			<section
				aria-labelledby="decisions-heading"
				className="border-y border-line bg-surface-soft"
			>
				<div className="page-container section-pad">
					<div className="flex flex-wrap items-end justify-between gap-6">
						<div className="max-w-2xl">
							<p className="eyebrow">Design decisions</p>
							<h2
								id="decisions-heading"
								className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
							>
								Production habits behind the workflow
							</h2>
							<p className="mt-5 text-base leading-8 text-muted">
								The interesting part of VCM is not the screen. It is how the server
								protects custody when requests race, expire, or arrive from the
								wrong employee.
							</p>
						</div>
						<Link href="/articles" className="btn-outline">
							All engineering notes
							<ArrowRightIcon className="h-4 w-4" />
						</Link>
					</div>

					<div className="mt-14 grid gap-7 md:grid-cols-2">
						{decisions.map((decision) => {
							const DecisionIcon = decision.icon;
							return (
								<article key={decision.title} className="card flex flex-col p-8">
									<span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-tint text-brand">
										<DecisionIcon className="h-5 w-5" />
									</span>
									<h3 className="mt-6 font-display text-lg font-semibold text-ink">
										{decision.title}
									</h3>
									<p className="mt-3 flex-1 text-sm leading-7 text-muted">
										{decision.description}
									</p>
									<Link
										href={`/articles/${decision.slug}`}
										className="btn-link mt-6 self-start"
									>
										{decision.linkLabel}
										<ArrowRightIcon className="h-4 w-4" />
									</Link>
								</article>
							);
						})}
					</div>
				</div>
			</section>

			<section aria-labelledby="notes-heading" className="bg-surface">
				<div className="page-container section-pad">
					<div className="max-w-2xl">
						<p className="eyebrow">Engineering notes</p>
						<h2
							id="notes-heading"
							className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							Notes from building VCM
						</h2>
						<p className="mt-5 text-base leading-8 text-muted">
							First-person write-ups on the backend decisions that make custody
							trustworthy: server authority, database invariants, opaque QR
							identifiers, transactional history, and transfer expiry.
						</p>
					</div>

					<div className="mt-14 grid gap-7 md:grid-cols-3">
						{latestArticles.map((article) => (
							<article key={article.slug} className="card flex flex-col p-7">
								<div className="flex flex-wrap items-center gap-3 text-xs text-muted">
									<span className="rounded-full bg-brand-tint px-2.5 py-1 font-semibold text-brand">
										{article.section}
									</span>
									<time dateTime={article.publishedAt}>
										{formatDate(article.publishedAt)}
									</time>
								</div>
								<h3 className="mt-5 font-display text-lg font-semibold leading-snug text-ink">
									<Link
										href={`/articles/${article.slug}`}
										className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
									>
										{article.title}
									</Link>
								</h3>
								<p className="mt-3 flex-1 text-sm leading-7 text-muted">
									{article.summary}
								</p>
								<Link
									href={`/articles/${article.slug}`}
									className="btn-link mt-6 self-start"
								>
									Read note
									<ArrowRightIcon className="h-4 w-4" />
								</Link>
							</article>
						))}
					</div>
				</div>
			</section>

			<section
				aria-labelledby="about-heading"
				className="border-y border-line bg-surface-soft"
			>
				<div className="page-container section-pad grid gap-14 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
					<div>
						<p className="eyebrow">About this project</p>
						<h2
							id="about-heading"
							className="mt-4 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
						>
							An independent prototype for custody-first operations
						</h2>
						<div className="mt-6 space-y-4 text-base leading-8 text-muted">
							<p>
								VCM is a self-contained MVP built to show how QR scanning, explicit
								lifecycle states, and transactional transfers can replace manual
								registers and scattered operational messages.
							</p>
							<p>
								It is not an official Vutto or Fitstok Trading product. Every
								employee, location, registration number, and record shown is
								fictional.
							</p>
							<p>
								The web and mobile clients are intentionally thin. Both call the
								same Fastify API and rely on the server for custody rules,
								permissions, and history.
							</p>
						</div>
						<div className="mt-8 flex flex-wrap gap-3">
							<ExternalLink href={siteConfig.webAppUrl} className="btn-secondary">
								Open the web app
							</ExternalLink>
							<ExternalLink href={siteConfig.apiDocsUrl} className="btn-outline">
								<CodeIcon className="h-4 w-4" />
								Browse API docs
							</ExternalLink>
						</div>
					</div>

					<div className="card p-7 sm:p-9">
						<h2 className="font-display text-xl font-semibold text-ink">
							Common questions
						</h2>
						<div className="mt-4 divide-y divide-line-soft">
							{faqs.map((faq) => (
								<details key={faq.question} className="group py-5">
									<summary className="cursor-pointer list-none rounded-sm pr-6 text-sm font-semibold text-ink marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
										{faq.question}
									</summary>
									<p className="mt-3 text-sm leading-7 text-muted">
										{faq.answer}
									</p>
								</details>
							))}
						</div>
					</div>
				</div>
			</section>

			<section aria-labelledby="cta-heading" className="bg-surface">
				<div className="page-container section-pad">
					<div className="relative overflow-hidden rounded-[28px] bg-ink px-8 py-14 sm:px-14 sm:py-20">
						<div
							aria-hidden="true"
							className="pointer-events-none absolute -top-28 -right-20 h-80 w-80 rounded-full bg-brand/35 blur-3xl"
						/>
						<div className="relative max-w-2xl">
							<p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
								Try it yourself
							</p>
							<h2
								id="cta-heading"
								className="mt-4 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl"
							>
								See the chain of custody in action.
							</h2>
							<p className="mt-5 text-base leading-8 text-white/70">
								Sign in to the web app, explore the API reference, or install the
								Android build for warehouse, workshop, and showroom teams.
							</p>
							<div className="mt-9 flex flex-wrap gap-3">
								<ExternalLink
									href={siteConfig.webAppUrl}
									className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
								>
									Try the web app
								</ExternalLink>
								<Link
									href="/download"
									className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
								>
									Download for Android
								</Link>
							</div>
						</div>
					</div>
				</div>
			</section>
		</div>
	);
}
