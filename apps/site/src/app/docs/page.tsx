import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
	title: 'Documentation',
};

const roles = [
	['Warehouse employee', 'Records vehicle entry, exit, and yard movement.'],
	['Runner', 'Accepts custody for transport and delivers vehicles between locations.'],
	['Workshop employee', 'Receives vehicles for inspection or refurbishment.'],
	['Showroom employee', 'Handles store custody and customer handovers.'],
	['Operations manager', 'Oversees transfers and resolves exceptions.'],
] as const;

const tocLinks = [
	{ href: '#overview', label: 'Overview' },
	{ href: '#workflow', label: 'Custody transfer workflow' },
	{ href: '#qr-codes', label: 'QR identifiers' },
	{ href: '#roles', label: 'Roles' },
	{ href: '#history', label: 'History and audit' },
] as const;

export default function DocsPage() {
	return (
		<div className="mx-auto w-full max-w-[1384px] space-y-12 px-6 py-12 sm:py-16 lg:px-10">
			<header className="max-w-3xl">
				<p className="eyebrow">Documentation</p>
				<h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
					How VCM works
				</h1>
				<p className="mt-4 text-base leading-7 text-muted">
					VCM tracks who has custody of a vehicle, where it is, and every movement that
					led there. This guide covers the core concepts and the standard transfer
					workflow.
				</p>
			</header>

			<nav aria-label="On this page" className="card p-5 sm:p-6">
				<p className="text-xs font-semibold uppercase tracking-wider text-muted">
					On this page
				</p>
				<ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
					{tocLinks.map((link) => (
						<li key={link.href}>
							<a
								href={link.href}
								className="rounded-full text-link underline-offset-4 transition-colors hover:text-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
							>
								{link.label}
							</a>
						</li>
					))}
				</ul>
			</nav>

			<section id="overview" aria-labelledby="overview-heading" className="scroll-mt-28">
				<h2 id="overview-heading" className="font-display text-2xl font-semibold text-ink">
					Overview
				</h2>
				<div className="mt-4 space-y-3 text-sm leading-7 text-ink-light">
					<p>
						Each vehicle has one active custodian, one operational location, and one
						lifecycle status at any point in time. A custody transfer is the only way
						those fields change.
					</p>
					<p>
						Locations are configurable. Typical operational locations include
						procurement points, yards, warehouses, workshops, stores, and customer
						locations.
					</p>
				</div>
			</section>

			<section id="workflow" aria-labelledby="workflow-heading" className="scroll-mt-28">
				<h2 id="workflow-heading" className="font-display text-2xl font-semibold text-ink">
					Custody transfer workflow
				</h2>
				<ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-7 text-ink-light marker:font-semibold marker:text-brand">
					<li>The current handler scans the vehicle QR code in the outward section.</li>
					<li>
						The handler scans the transporter QR code to generate an outward transfer
						request.
					</li>
					<li>
						The transporter scans the vehicle QR code to accept custody. Acceptance must
						happen within the configured window.
					</li>
					<li>
						At the destination, the receiving handler scans the vehicle QR code and
						confirms delivery.
					</li>
					<li>
						The transfer completes, updating custody, location, lifecycle status, and
						movement history together.
					</li>
				</ol>
				<p className="mt-4 text-sm leading-7 text-muted">
					Transfers are validated against the vehicle&apos;s current custodian and state.
					A rejected, cancelled, or expired transfer never changes custody.
				</p>
			</section>

			<section id="qr-codes" aria-labelledby="qr-heading" className="scroll-mt-28">
				<h2 id="qr-heading" className="font-display text-2xl font-semibold text-ink">
					QR identifiers
				</h2>
				<div className="mt-4 space-y-3 text-sm leading-7 text-ink-light">
					<p>
						Vehicle QR codes contain an opaque identifier rather than sensitive vehicle
						or employee details. Employees scan the same code to fetch vehicle details
						from the server.
					</p>
					<p>
						When a physical QR label is missing or unreadable, the vehicle registration
						number can be used to look up the vehicle record during operations.
					</p>
				</div>
			</section>

			<section id="roles" aria-labelledby="roles-heading" className="scroll-mt-28">
				<h2 id="roles-heading" className="font-display text-2xl font-semibold text-ink">
					Roles
				</h2>
				<p className="mt-4 text-sm leading-7 text-muted">
					Access is role-based and enforced by the backend. The mobile app adapts
					available actions to the signed-in employee.
				</p>
				<div className="card mt-4 overflow-x-auto">
					<table className="min-w-full divide-y divide-line-soft text-left text-sm">
						<caption className="sr-only">
							VCM operational roles and responsibilities
						</caption>
						<thead className="bg-surface-soft text-xs uppercase tracking-wider text-muted">
							<tr>
								<th scope="col" className="px-4 py-3 font-semibold">
									Role
								</th>
								<th scope="col" className="px-4 py-3 font-semibold">
									Responsibility
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-line-soft">
							{roles.map(([role, responsibility]) => (
								<tr key={role}>
									<th scope="row" className="px-4 py-3 font-medium text-ink">
										{role}
									</th>
									<td className="px-4 py-3 text-ink-light">{responsibility}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>

			<section id="history" aria-labelledby="history-heading" className="scroll-mt-28">
				<h2 id="history-heading" className="font-display text-2xl font-semibold text-ink">
					History and audit
				</h2>
				<div className="mt-4 space-y-3 text-sm leading-7 text-ink-light">
					<p>
						Completed, rejected, and cancelled transfers stay in the movement history.
						History records are never overwritten, so teams can reconstruct what
						happened to a vehicle.
					</p>
					<p>
						State changes and their history entries are written in the same database
						transaction to keep the record consistent during failures or concurrent
						requests.
					</p>
				</div>
			</section>

			<div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-soft p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
				<div>
					<h2 className="font-display text-lg font-semibold text-ink">
						Ready to try the mobile app?
					</h2>
					<p className="mt-1.5 text-sm leading-6 text-muted">
						Download the Android build or read the latest operational notes.
					</p>
				</div>
				<div className="flex flex-wrap gap-3">
					<Link href="/download" className="btn-primary">
						Download
					</Link>
					<Link href="/articles" className="btn-outline">
						Read articles
					</Link>
				</div>
			</div>
		</div>
	);
}
