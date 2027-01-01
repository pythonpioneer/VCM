import type { DiagramId } from '@/content/document';

/**
 * Static, theme-aware SVG diagrams. Each diagram exposes a title and
 * description for assistive technology and is paired with a visible caption.
 */
export function ArchitectureDiagram({ diagram }: { diagram: DiagramId }) {
	return diagram === 'system-map' ? <SystemMapDiagram /> : <HandoverLifecycleDiagram />;
}

function SystemMapDiagram() {
	return (
		<svg
			viewBox="0 0 880 450"
			role="img"
			aria-labelledby="system-map-title system-map-desc"
			className="h-auto w-full min-w-[720px] text-ink"
			xmlns="http://www.w3.org/2000/svg"
		>
			<title id="system-map-title">VCM system map</title>
			<desc id="system-map-desc">
				The web console and mobile app send HTTPS requests through nginx to the Fastify API.
				The API reads and writes PostgreSQL and falls back to PostgreSQL when Redis is
				unavailable. The public site is a static export outside this request path.
			</desc>
			<defs>
				<marker
					id="system-map-arrow"
					viewBox="0 0 10 10"
					refX="8"
					refY="5"
					markerWidth="7"
					markerHeight="7"
					orient="auto-start-reverse"
				>
					<path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted)" />
				</marker>
			</defs>

			<g className="text-muted" fontSize="11" fontWeight="600" letterSpacing="0.08em">
				<text x="18" y="20">
					CLIENTS
				</text>
				<text x="230" y="20">
					EDGE
				</text>
				<text x="410" y="20">
					APPLICATION
				</text>
				<text x="650" y="20">
					DATA
				</text>
			</g>

			{/* Web client */}
			<g>
				<rect
					x="18"
					y="34"
					width="170"
					height="72"
					rx="14"
					className="fill-surface stroke-line"
					strokeWidth="1.5"
				/>
				<rect x="18" y="34" width="5" height="72" rx="2.5" fill="var(--brand)" />
				<text x="34" y="61" fontSize="14" fontWeight="600" fill="var(--ink)">
					Web console
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="34" y="79">
						React SPA
					</text>
					<text x="34" y="95">
						HttpOnly session cookies
					</text>
				</g>
			</g>

			{/* Mobile client */}
			<g>
				<rect
					x="18"
					y="122"
					width="170"
					height="72"
					rx="14"
					className="fill-surface stroke-line"
					strokeWidth="1.5"
				/>
				<rect x="18" y="122" width="5" height="72" rx="2.5" fill="var(--brand)" />
				<text x="34" y="149" fontSize="14" fontWeight="600" fill="var(--ink)">
					Mobile app
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="34" y="167">
						Expo + QR camera
					</text>
					<text x="34" y="183">
						SecureStore tokens
					</text>
				</g>
			</g>

			{/* nginx */}
			<g>
				<rect
					x="230"
					y="72"
					width="130"
					height="150"
					rx="14"
					className="fill-surface-soft stroke-line"
					strokeWidth="1.5"
				/>
				<text
					x="295"
					y="112"
					textAnchor="middle"
					fontSize="14"
					fontWeight="600"
					fill="var(--ink)"
				>
					nginx
				</text>
				<g fontSize="11" fill="var(--muted)" textAnchor="middle">
					<text x="295" y="134">
						TLS termination
					</text>
					<text x="295" y="151">
						Serves web SPA
					</text>
					<text x="295" y="168">
						Proxies /api
					</text>
				</g>
				<text
					x="295"
					y="197"
					textAnchor="middle"
					fontSize="10"
					fontWeight="600"
					letterSpacing="0.06em"
					fill="var(--brand-text)"
				>
					HTTPS
				</text>
			</g>

			{/* API */}
			<g>
				<rect
					x="410"
					y="56"
					width="180"
					height="182"
					rx="14"
					className="fill-surface stroke-line"
					strokeWidth="1.5"
				/>
				<rect x="410" y="56" width="180" height="5" rx="2.5" fill="var(--brand)" />
				<text x="426" y="88" fontSize="14" fontWeight="600" fill="var(--ink)">
					Fastify API
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="426" y="108">
						Auth + RBAC hooks
					</text>
					<text x="426" y="125">
						REST modules
					</text>
					<text x="426" y="142">
						Transaction services
					</text>
					<text x="426" y="159">
						Validation + errors
					</text>
					<text x="426" y="176">
						Prisma + cache client
					</text>
				</g>
			</g>

			{/* PostgreSQL */}
			<g>
				<rect
					x="650"
					y="34"
					width="180"
					height="102"
					rx="14"
					className="fill-surface-soft stroke-line"
					strokeWidth="1.5"
				/>
				<text x="666" y="64" fontSize="14" fontWeight="600" fill="var(--ink)">
					PostgreSQL 17
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="666" y="84">
						Source of truth
					</text>
					<text x="666" y="101">
						Custody, handovers, history
					</text>
					<text x="666" y="118">
						Transactions + relations
					</text>
				</g>
			</g>

			{/* Redis */}
			<g>
				<rect
					x="650"
					y="158"
					width="180"
					height="102"
					rx="14"
					className="fill-surface-soft stroke-line"
					strokeWidth="1.5"
				/>
				<text x="666" y="188" fontSize="14" fontWeight="600" fill="var(--ink)">
					Redis 8
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="666" y="208">
						Scoped read caches
					</text>
					<text x="666" y="225">
						Bounded TTLs
					</text>
					<text x="666" y="242">
						Failure falls back to SQL
					</text>
				</g>
			</g>

			{/* Request arrows */}
			<g fill="none" stroke="var(--muted)" strokeWidth="1.6">
				<path d="M 188 72 C 208 72, 210 108, 230 108" markerEnd="url(#system-map-arrow)" />
				<path
					d="M 188 158 C 208 158, 210 172, 230 172"
					markerEnd="url(#system-map-arrow)"
				/>
				<path d="M 360 148 L 408 148" markerEnd="url(#system-map-arrow)" />
				<path d="M 590 112 C 618 112, 622 86, 648 86" markerEnd="url(#system-map-arrow)" />
				<path
					d="M 590 186 C 618 186, 622 208, 648 208"
					markerEnd="url(#system-map-arrow)"
				/>
			</g>
			<g fontSize="10" fill="var(--muted)">
				<text x="596" y="78">
					SQL
				</text>
				<text x="596" y="220">
					cache
				</text>
			</g>

			{/* Public site is isolated from runtime data */}
			<g>
				<rect
					x="18"
					y="316"
					width="812"
					height="104"
					rx="14"
					className="fill-surface-soft"
					stroke="var(--line)"
					strokeWidth="1.5"
					strokeDasharray="6 6"
				/>
				<text x="36" y="346" fontSize="14" fontWeight="600" fill="var(--ink)">
					Public site (this site)
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="36" y="366">
						Next.js static export, deployed to Cloudflare Pages
					</text>
					<text x="36" y="384">
						No runtime API calls, database access, sessions, or secrets
					</text>
					<text x="36" y="402">
						Outside the operational request path
					</text>
				</g>
				<text
					x="812"
					y="346"
					textAnchor="end"
					fontSize="10"
					fontWeight="600"
					letterSpacing="0.06em"
					fill="var(--brand-text)"
				>
					STATIC
				</text>
			</g>
		</svg>
	);
}

function HandoverLifecycleDiagram() {
	return (
		<svg
			viewBox="0 0 860 300"
			role="img"
			aria-labelledby="handover-diagram-title handover-diagram-desc"
			className="h-auto w-full min-w-[680px] text-ink"
			xmlns="http://www.w3.org/2000/svg"
		>
			<title id="handover-diagram-title">Handover request lifecycle</title>
			<desc id="handover-diagram-desc">
				A pending handover becomes accepted when a recipient successfully claims it before
				expiry. Runner handovers past their expiry become expired, while logistics handovers
				have no expiry. Rejected and cancelled exist only as enum values in the current MVP.
			</desc>
			<defs>
				<marker
					id="handover-diagram-arrow"
					viewBox="0 0 10 10"
					refX="8"
					refY="5"
					markerWidth="7"
					markerHeight="7"
					orient="auto-start-reverse"
				>
					<path d="M 0 0 L 10 5 L 0 10 z" fill="var(--muted)" />
				</marker>
			</defs>

			<circle cx="48" cy="140" r="6" fill="var(--brand)" />
			<path
				d="M 54 140 L 146 140"
				fill="none"
				stroke="var(--muted)"
				strokeWidth="1.6"
				markerEnd="url(#handover-diagram-arrow)"
			/>

			{/* Pending */}
			<g>
				<rect
					x="150"
					y="98"
					width="190"
					height="84"
					rx="14"
					className="fill-surface stroke-line"
					strokeWidth="1.5"
				/>
				<text x="168" y="130" fontSize="14" fontWeight="600" fill="var(--ink)">
					PENDING
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="168" y="150">
						Runner or logistics request
					</text>
					<text x="168" y="167">
						Custody not yet transferred
					</text>
				</g>
			</g>
			<g fontSize="10" fill="var(--muted)">
				<text x="150" y="208">
					Runner: expiresAt = now + 10 min
				</text>
				<text x="150" y="224">
					Logistics: expiresAt = null
				</text>
			</g>

			{/* Accepted */}
			<g>
				<rect
					x="450"
					y="28"
					width="210"
					height="84"
					rx="14"
					className="fill-surface stroke-line"
					strokeWidth="1.5"
				/>
				<rect x="450" y="28" width="210" height="5" rx="2.5" fill="var(--brand)" />
				<text x="468" y="60" fontSize="14" fontWeight="600" fill="var(--ink)">
					ACCEPTED
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="468" y="80">
						Conditional claim + custody update
					</text>
					<text x="468" y="97">
						Movement + status history commit
					</text>
				</g>
			</g>

			{/* Expired */}
			<g>
				<rect
					x="450"
					y="176"
					width="210"
					height="84"
					rx="14"
					className="fill-surface stroke-line"
					strokeWidth="1.5"
				/>
				<text x="468" y="208" fontSize="14" fontWeight="600" fill="var(--ink)">
					EXPIRED
				</text>
				<g fontSize="11" fill="var(--muted)">
					<text x="468" y="228">
						Persisted on late accept (410)
					</text>
					<text x="468" y="245">
						or lazily cleaned later
					</text>
				</g>
			</g>

			{/* Transitions */}
			<g fill="none" stroke="var(--muted)" strokeWidth="1.6">
				<path
					d="M 332 118 C 380 118, 394 72, 446 72"
					markerEnd="url(#handover-diagram-arrow)"
				/>
				<path
					d="M 332 164 C 380 164, 394 214, 446 214"
					markerEnd="url(#handover-diagram-arrow)"
				/>
			</g>
			<g fontSize="10" fill="var(--muted)">
				<text x="350" y="78">
					accept before expiry
				</text>
				<text x="350" y="230">
					runner TTL passes
				</text>
			</g>

			{/* Enum-only states */}
			<g>
				<rect
					x="698"
					y="104"
					width="146"
					height="92"
					rx="14"
					fill="none"
					stroke="var(--line)"
					strokeWidth="1.5"
					strokeDasharray="5 5"
				/>
				<text x="714" y="132" fontSize="12" fontWeight="600" fill="var(--muted)">
					REJECTED
				</text>
				<text x="714" y="150" fontSize="12" fontWeight="600" fill="var(--muted)">
					CANCELLED
				</text>
				<text x="714" y="172" fontSize="10" fill="var(--muted)">
					enum values only
				</text>
				<text x="714" y="186" fontSize="10" fill="var(--muted)">
					no routes yet
				</text>
			</g>
		</svg>
	);
}
