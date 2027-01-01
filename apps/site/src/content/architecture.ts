import type { DocumentSection } from '@/content/document';

export interface ArchitecturePage {
	slug: string;
	path: string;
	navLabel: string;
	title: string;
	description: string;
	readingMinutes: number;
	sections: readonly DocumentSection[];
}

const pages: readonly ArchitecturePage[] = [
	{
		slug: 'overview',
		path: '/architecture',
		navLabel: 'Overview',
		title: 'Architecture overview',
		description:
			'How VCM separates web and mobile clients, a Fastify API, PostgreSQL, and Redis so custody stays server-authoritative.',
		readingMinutes: 6,
		sections: [
			{
				heading: 'A custody system with one authority',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'VCM is a TypeScript monorepo for tracking a vehicle from procurement through storage, repair, and handover. Two operational clients, a React web console and an Expo mobile app, talk to one Fastify API. PostgreSQL is the source of truth; Redis holds short-lived read caches with database fallback.',
							'The defining constraint is that clients never write custody fields directly. A scan becomes a request such as "accept this handover". The API authenticates the employee, checks permissions and resource scope, verifies the vehicle is still in the expected state, and then commits the custody change and its history together.',
							'The public site you are reading is deliberately separate. It is a static Next.js export deployed to Cloudflare Pages, with no runtime API calls, database access, or secrets. Its job is to explain the system and link to the live clients and API reference.',
						],
					},
					{
						kind: 'diagram',
						diagram: 'system-map',
						caption:
							'Runtime containers and data flow. The public site is intentionally outside the operational request path.',
					},
				],
			},
			{
				heading: 'Design principles',
				blocks: [
					{
						kind: 'list',
						items: [
							'**Server authority.** Role permissions, location scope, workflow state, and expiry are evaluated by the API on every protected request. Hiding a button in a client is treated as presentation, not security.',
							'**Current state is small; history is durable.** The `vehicles` row holds only the present status, location, and custodian. Accepted movements and status transitions live in separate append-only tables.',
							'**One request model for two transport modes.** Runner handovers and logistics-service moves share `VehicleHandover`, differences are captured by `medium` and workflow fields, and both produce the same movement history.',
							'**Thin operational clients.** Web and mobile use shared contracts and TanStack Query instead of duplicating custody rules. The mobile app adds QR scanning and secure on-device session storage.',
							'**Boring operations first.** One Fastify process, PostgreSQL, Redis as a bounded cache, Docker Compose on a single host, and a static marketing site avoid infrastructure the MVP does not need.',
						],
					},
				],
			},
			{
				heading: 'Runtime responsibilities',
				blocks: [
					{
						kind: 'table',
						columns: ['Surface', 'Stack', 'Responsibility'],
						rows: [
							[
								'Web app',
								'React 19, Vite, React Router, TanStack Query, Tailwind CSS',
								'A browser operations console for inventory, employees, locations, custody steps, and history. It uses HttpOnly session cookies and calls `/api` through nginx.',
							],
							[
								'Mobile app',
								'Expo, React Native, Expo Router, Expo Camera, TanStack Query',
								'Field workflows: QR scanning, dispatch, pickup, dropoff, receipt, and history. Tokens are stored with Expo SecureStore and sent as bearer credentials.',
							],
							[
								'Public site',
								'Next.js 16 static export, Tailwind CSS',
								'Project narrative, architecture reference, engineering notes, and download links. Built to static files and hosted on Cloudflare Pages.',
							],
							[
								'API',
								'Fastify 5, TypeBox, Pino, Prisma',
								'REST endpoints under `/auth`, `/employees`, `/locations`, `/vehicles`, `/qr`, and `/custody`; JWT authentication, RBAC, OpenAPI documentation, and transactional custody workflows.',
							],
							[
								'Data layer',
								'PostgreSQL 17, Redis 8',
								'PostgreSQL stores all durable records. Redis caches employee, location, and vehicle list reads with bounded lifetimes and database fallback.',
							],
							[
								'Delivery',
								'Docker Compose, nginx, GitHub Actions, GHCR',
								'nginx terminates TLS, serves the web SPA, and proxies `/api` over a private network to the API container. Images are tagged with the Git commit SHA.',
							],
						],
					},
				],
			},
			{
				heading: 'Request lifecycle',
				blocks: [
					{
						kind: 'steps',
						items: [
							{
								title: 'Client sends intent',
								description:
									'A scan or form action becomes a typed request. Vehicle lookup accepts either the opaque QR UUID or a normalized RC number where the screen supports manual fallback.',
							},
							{
								title: 'Authentication hook resolves the session',
								description:
									'Fastify reads a bearer token or the `vcm_access_token` cookie, verifies the HS256 JWT signature and claims, and attaches the employee ID, role, and location to the request.',
							},
							{
								title: 'Authorization and resource scope are checked',
								description:
									'The route guard checks role permissions. Services then apply narrower rules such as "this vehicle must be at your location" or "only the assigned runner may accept".',
							},
							{
								title: 'Runtime schemas validate the payload',
								description:
									'TypeBox schemas and shared field validators reject malformed identifiers, missing destinations, and stale transport fields before workflow code runs.',
							},
							{
								title: 'A service executes the workflow in a transaction',
								description:
									'State checks, conditional updates, handover status, movement snapshots, and status history commit together. A failed guard rolls the whole transaction back.',
							},
							{
								title: 'The API returns an explicit outcome',
								description:
									'Successful commands return the updated resource. Expected workflow failures become `400`, `403`, `404`, `409`, or `410` responses; unexpected failures return a generic `500` without stack traces.',
							},
						],
					},
				],
			},
			{
				heading: 'Repository map',
				blocks: [
					{
						kind: 'table',
						columns: ['Path', 'Contents'],
						rows: [
							[
								'`apps/api`',
								'Fastify backend organized by feature modules, with auth and RBAC plugins, error handling, health probes, and OpenAPI routes.',
							],
							[
								'`apps/web`',
								'Vite React SPA organized by feature and page, with an API client, auth session layer, and permission-aware route guards.',
							],
							[
								'`apps/mobile`',
								'Expo Router application with feature folders for auth, custody, vehicles, employees, locations, QR generation, and profile.',
							],
							[
								'`apps/site`',
								'This static public site: landing page, architecture reference, engineering notes, and download page.',
							],
							[
								'`packages/database`',
								'Prisma schema, committed migrations, generated client, and database service helpers.',
							],
							[
								'`packages/shared`',
								'Platform-independent API contracts, role helpers, validation schemas, and parsing functions shared by clients and API.',
							],
							[
								'`infrastructure`',
								'Local Docker Compose for PostgreSQL and Redis, plus production Dockerfiles, nginx configuration, and the single-host Compose stack.',
							],
						],
					},
				],
			},
			{
				heading: 'Scope and current boundaries',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'VCM is an MVP for one operating company. The schema has no tenant identifier or row-level isolation, and there is no organization-switching layer. That keeps the custody model direct, but multi-tenant SaaS would require a deliberate data-isolation redesign rather than a configuration flag.',
							'Offline custody changes, live GPS tracking, payments, customer marketplace flows, image uploads, and an AI assistant are outside the implemented system. The public clients share one API and one PostgreSQL dataset.',
						],
					},
					{
						kind: 'callout',
						tone: 'note',
						title: 'Static by design',
						paragraphs: [
							'This site can describe the architecture because every page is generated at build time. No operational data is fetched into the static export, which also keeps its attack surface small.',
						],
					},
					{
						kind: 'links',
						title: 'Continue through the architecture reference',
						items: [
							{
								href: '/architecture/domain',
								label: 'Domain model and invariants',
								description:
									'Entities, lifecycle states, custody shape, and how each rule is enforced.',
							},
							{
								href: '/architecture/workflows',
								label: 'Handover workflows',
								description:
									'Runner and logistics paths, server-side expiry, and concurrency semantics.',
							},
							{
								href: '/architecture/security',
								label: 'Security and access control',
								description:
									'Sessions, permissions, resource scoping, and QR identifier handling.',
							},
							{
								href: '/architecture/operations',
								label: 'Delivery and operations',
								description:
									'Single-host deployment, release pipeline, caching, and health probes.',
							},
						],
					},
				],
			},
		],
	},
	{
		slug: 'domain',
		path: '/architecture/domain',
		navLabel: 'Domain model',
		title: 'Domain model and invariants',
		description:
			'VCM stores current custody on the vehicle, immutable movement and status history beside it, and every handover attempt in between.',
		readingMinutes: 7,
		sections: [
			{
				heading: 'Entities at a glance',
				blocks: [
					{
						kind: 'table',
						columns: ['Entity', 'Purpose', 'Notable fields'],
						rows: [
							[
								'`Vehicle`',
								'Current operational state and identity',
								'Unique vehicle code, chassis number, optional engine and registration numbers; status; procurement location; current location and custodian pointers.',
							],
							[
								'`Employee`',
								'Authenticated actor and potential custodian',
								'Unique employee code, email, and optional phone; password hash; role; optional assigned location; active flag.',
							],
							[
								'`Location`',
								'Configurable operational point',
								'Unique code; type (`PROCUREMENT_POINT`, `YARD`, `WAREHOUSE`, `WORKSHOP`, `STORE`, `CUSTOMER`); active flag.',
							],
							[
								'`VehicleHandover`',
								'One dispatch or dropoff request',
								'Source and target custody, intended destination, medium, logistics vehicle number, expiry, status, initiator, responder, timestamps.',
							],
							[
								'`VehicleMovement`',
								'Immutable snapshot of an accepted handover',
								'Source and destination custody snapshots, medium, logistics vehicle number, initiator, acceptor, remarks, `movedAt`; one row per accepted handover.',
							],
							[
								'`VehicleStatusHistory`',
								'Immutable audit of lifecycle status changes',
								'Previous and next status, triggering handover, actor, timestamp.',
							],
							[
								'`RefreshToken`',
								'Session renewal state',
								'SHA-256 token hash, expiry, revocation timestamp; linked to an employee.',
							],
						],
					},
				],
			},
			{
				heading: 'Two kinds of state',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'`Vehicle` answers "where is this vehicle and who holds it right now?". Those fields are expected to change. If history lived only there, every successful handover would erase the previous one.',
							'History answers "how did it get here?". `VehicleMovement` is written only when a pending handover is accepted and custody actually changes. `VehicleStatusHistory` captures lifecycle transitions, including the dispatch-time transition to `IN_TRANSIT` for logistics. Neither history table has an update or delete path in the application.',
							'`VehicleHandover` sits between the two. It records the request itself (including attempts that expire) and links accepted requests one-to-one to their movement row.',
						],
					},
				],
			},
			{
				heading: 'How custody is represented',
				blocks: [
					{
						kind: 'list',
						items: [
							'A vehicle at a location has `currentLocationId` set and `currentCustodianId` null. Location types are configurable, but only procurement points, yards, warehouses, workshops, and stores are eligible custody destinations.',
							'A vehicle held by a runner has `currentCustodianId` set to that employee and `currentLocationId` null. Only an active employee with the `RUNNER` role can receive that custody.',
							'A logistics-service move leaves the vehicle under its source location while `status` becomes `IN_TRANSIT`. Custody transfers only when destination staff accept the pending handover.',
							`Customer destinations are rejected by custody dispatch. Selling a vehicle belongs to a future sales workflow, not to a handover.`,
						],
					},
				],
			},
			{
				heading: 'Lifecycle status transitions',
				blocks: [
					{
						kind: 'table',
						columns: ['Status', 'Reached when', 'Notes'],
						rows: [
							[
								'`PROCURED`',
								'Vehicle is created, or arrives at a procurement point',
								'The default status for a new record. New vehicles start at their procurement location with no employee custodian.',
							],
							[
								'`IN_TRANSIT`',
								'Runner accepts a pickup, or a logistics dispatch is created',
								'Runner custody is `EMPLOYEE`; logistics transit keeps source-location custody until receipt.',
							],
							[
								'`IN_INVENTORY`',
								'Custody is accepted at a warehouse, yard, or store',
								'Destination location holds the vehicle after acceptance.',
							],
							[
								'`UNDER_REPAIR`',
								'Custody is accepted at a workshop',
								'Workshop staff can dispatch and accept at their assigned location.',
							],
							[
								'`SOLD`',
								'Not produced by the custody module',
								'Terminal status; dispatch and acceptance services reject sold vehicles.',
							],
						],
					},
				],
			},
			{
				heading: 'Invariants and how they are enforced',
				blocks: [
					{
						kind: 'table',
						columns: ['Invariant', 'Enforcement'],
						rows: [
							[
								'Vehicle business identifiers stay unique',
								'PostgreSQL unique indexes on vehicle code, chassis number, engine number, and registration number. Prisma `P2002` errors become `409 Conflict`.',
							],
							[
								'Only one custody form is current',
								'Location fields are mutually exclusive by workflow: runner acceptance clears the location, location receipt clears the custodian. Vehicle updates use the expected source custody in their `WHERE` clause.',
							],
							[
								'One pending handover per vehicle',
								'The custody service checks inside the transaction, expires stale attempts, and relies on a `PENDING`-scoped lookup. The current Prisma migration does not add a partial unique index for this rule.',
							],
							[
								'Only the assigned runner can accept a pickup',
								'The route requires custody permission, then the service verifies role `RUNNER` and `toEmployeeId === auth.employeeId`. Admins and operations managers cannot stand in as the runner.',
							],
							[
								'A runner cannot hold two vehicles',
								'The dispatch and acceptance services look up existing runner custody and reject another vehicle. This is a service-level guard.',
							],
							[
								'A runner must deliver to the assigned destination',
								'Dispatch stores `targetLocationId`; dropoff compares the scanned location against that target before creating the pending location handover.',
							],
							[
								'One movement per accepted handover',
								'`VehicleMovement.handoverId` is unique, so a handover cannot produce two movement snapshots.',
							],
							[
								'History is append-only',
								'No update or delete code paths exist for movement or status-history rows, and foreign keys use `RESTRICT` so referenced records cannot be removed casually.',
							],
						],
					},
				],
			},
			{
				heading: 'Hardening opportunities',
				blocks: [
					{
						kind: 'callout',
						tone: 'warning',
						title: 'Not every rule is a database constraint yet',
						paragraphs: [
							'The current implementation prevents conflicting custody acceptance through conditional updates and transactions. It does not yet have database `CHECK` constraints for custody shape or partial unique indexes for one pending handover per vehicle and one held vehicle per runner. Adding those indexes and constraints would close races that service-level checks alone cannot guarantee.',
							'Request idempotency keys are also not present. A retry that arrives after an accepted handover is rejected as a conflict rather than replayed as the original success response.',
						],
					},
				],
			},
		],
	},
	{
		slug: 'workflows',
		path: '/architecture/workflows',
		navLabel: 'Handover workflows',
		title: 'Custody handover workflows',
		description:
			'The runner and logistics paths share one handover model, server-evaluated expiry, conditional acceptance, and transactional history.',
		readingMinutes: 7,
		sections: [
			{
				heading: 'One lifecycle, two transport modes',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Every custody move is a handover request. The medium decides whether custody passes through an employee or stays with a location while an external logistics vehicle moves the bike. Acceptance is always what changes the vehicle row.',
						],
					},
					{
						kind: 'diagram',
						diagram: 'handover-lifecycle',
						caption:
							'Handover request states. Expiry cleanup is lazy; only the acceptance path claims a pending row.',
					},
				],
			},
			{
				heading: 'Handover states',
				blocks: [
					{
						kind: 'list',
						items: [
							'`PENDING` is the starting state for both dispatch and runner dropoff. Runner handovers carry an expiry; logistics handovers have `expiresAt = null`.',
							'`ACCEPTED` is set only by the conditional claim in the acceptance transaction. The same transaction updates the vehicle and writes movement and status-history rows.',
							'`EXPIRED` is persisted when an overdue handover is presented for acceptance, or lazily when a later dispatch or dropoff cleans up stale rows for that vehicle.',
							'`REJECTED` and `CANCELLED` exist in the shared enum and schema, but the MVP exposes no reject or cancel endpoints. Clients cannot transition a request into those states yet.',
						],
					},
				],
			},
			{
				heading: 'Runner flow: location to runner to location',
				blocks: [
					{
						kind: 'steps',
						items: [
							{
								title: 'Dispatch from the source location',
								description:
									'An authorized employee at the source location scans or enters the vehicle, selects an active destination and an active runner, and submits. The service verifies the source location scope, rejects sold vehicles and customer destinations, rejects self-destination, checks that the runner holds no vehicle and has no live pending request, expires stale vehicle handovers, and creates a pending handover with a ten-minute expiry. The vehicle row does not change yet.',
							},
							{
								title: 'Runner pickup',
								description:
									'The assigned runner scans the vehicle QR and calls acceptance. After authorization, the service checks expiry, the source custody, and runner availability. A conditional update claims the handover and moves the vehicle to `EMPLOYEE` custody with status `IN_TRANSIT`.',
							},
							{
								title: 'Runner dropoff scan',
								description:
									'At the destination, the runner scans the location QR. The service checks that the location is active and equals the target saved at dispatch, then creates a pending dropoff from the runner to that location, again with a ten-minute expiry. Custody still belongs to the runner.',
							},
							{
								title: 'Destination receipt',
								description:
									'Staff at the destination location scan the vehicle QR. After checking destination scope, expiry, and source custody, the service claims the handover, assigns location custody, derives the lifecycle status from the location type, and writes the movement snapshot and status history in one transaction.',
							},
						],
					},
				],
			},
			{
				heading: 'Logistics flow: location to location',
				blocks: [
					{
						kind: 'steps',
						items: [
							{
								title: 'Dispatch with logistics details',
								description:
									'The source handler selects logistics service instead of a runner and records the external vehicle number. The service creates a pending location-to-location handover with no expiry, conditionally moves the vehicle to `IN_TRANSIT` while keeping its source location, and records the status change in the same transaction. There is no pickup scan.',
							},
							{
								title: 'Destination receipt',
								description:
									'When the bike arrives, destination staff scan its QR. Acceptance closes the pending handover, conditionally replaces location custody, derives the destination status, and writes the movement with the logistics vehicle number preserved as an immutable fact.',
							},
						],
					},
				],
			},
			{
				heading: 'Expiry is evaluated on the server',
				blocks: [
					{
						kind: 'list',
						items: [
							'Runner handovers expire after `HANDOVER_TTL_MS = 600000` (ten minutes); the same constant is mirrored in shared contracts so clients can render a countdown without deciding validity.',
							'Authorization runs before timeout handling on acceptance, so an unrelated employee cannot use the expiry response to probe whether a vehicle has a pending request.',
							'If the assigned recipient accepts an overdue request, the transaction persists `EXPIRED` and returns `410 Gone`; custody and history do not change.',
							'The pending list filters out expired requests. New dispatch or dropoff calls mark stale requests for that vehicle as expired so a fresh attempt is not blocked by an old one.',
							'There is no background expiry worker. Expired status becomes durable when a request is presented or a later workflow touches the same vehicle; until then, the row may still read `PENDING` with a past expiry.',
						],
					},
				],
			},
			{
				heading: 'Concurrency and failure semantics',
				blocks: [
					{
						kind: 'table',
						columns: ['Situation', 'Guard', 'Outcome'],
						rows: [
							[
								'Two recipients accept the same handover',
								'Claim updates only a row that is still `PENDING` and unexpired.',
								'One transaction wins; the other sees that no pending handover remains and returns `409 Conflict`.',
							],
							[
								'Vehicle custody changed after dispatch',
								'Vehicle update matches the expected source location or custodian.',
								'Conditional update affects zero rows, the transaction aborts, and no movement is written.',
							],
							[
								'Destination was deactivated or became invalid',
								'Acceptance reloads the destination and derives its status.',
								'Request fails with `409 Conflict`; handover stays unaccepted.',
							],
							[
								'Runner scans the wrong location',
								'Dropoff compares the scanned ID with the dispatch target.',
								'Request fails with `400 Bad Request`; the runner keeps custody.',
							],
							[
								'A write fails mid-acceptance',
								'All changes share one Prisma transaction.',
								'Vehicle update, handover claim, movement, and status history roll back together.',
							],
							[
								'Acceptance arrives after expiry',
								'Expiry is checked after authorization and before custody changes.',
								'The transaction records `EXPIRED` and returns `410 Gone` with no custody change.',
							],
						],
					},
				],
			},
			{
				heading: 'Current MVP surface',
				blocks: [
					{
						kind: 'callout',
						tone: 'note',
						title: 'What is not automated',
						paragraphs: [
							'There are no push notifications, reject or cancel routes, or scheduled cleanup jobs. Recipients discover pending work by listing handovers scoped to them, and clients show countdowns for convenience while the server remains the authority on validity.',
						],
					},
				],
			},
		],
	},
	{
		slug: 'security',
		path: '/architecture/security',
		navLabel: 'Security & access',
		title: 'Security and access control',
		description:
			'JWT sessions, rotating refresh tokens, role permissions, resource scoping, and opaque QR identifiers keep custody decisions on the API.',
		readingMinutes: 7,
		sections: [
			{
				heading: 'Trust boundaries',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Both clients run on devices the system does not control. The API therefore assumes every identifier, role hint, and state transition in a request may be wrong or malicious until it has been checked server-side. Possessing a QR label proves nothing about the right to act on it.',
							'The public site is outside the operational trust boundary: it is a read-only static export with no session, no API proxy, and no secrets. The web app and API share an origin in production through nginx; the mobile app calls the API directly.',
						],
					},
				],
			},
			{
				heading: 'Authentication and sessions',
				blocks: [
					{
						kind: 'list',
						items: [
							'**Password login.** Employees sign in with email, employee code, or phone plus a password verified with Argon2id. Unknown or inactive accounts still run a dummy verification before receiving the same `401` response, reducing timing and message clues about account existence.',
							'**Access tokens.** The API issues a short-lived HS256 JWT containing the employee ID, role, location ID, issuer, audience, token type, and a unique ID. Default lifetime is 15 minutes. Every protected request validates the signature, claims, and expiry; the token is not rechecked against the database.',
							"**Refresh tokens.** A 48-byte random value is returned once; only its SHA-256 hash is stored. Default lifetime is seven days. Refresh rotates the token, and presenting an already-revoked token triggers revocation of the employee's other refresh tokens. Inactive or expired sessions are rejected.",
							'**Web storage.** The API sets `vcm_access_token` and `vcm_refresh_token` as HttpOnly, SameSite=Lax cookies with the Secure flag controlled by validated environment config (default true). The SPA keeps only a non-sensitive employee snapshot in memory and uses Web Locks to serialize refresh requests across tabs.',
							'**Mobile storage.** Expo SecureStore keeps the access token, refresh token, and employee snapshot in the device keychain with device-only accessibility. The client sends bearer access tokens and passes the refresh token in the request body for rotation or logout.',
							'**Logout.** The API revokes the refresh-token hash and clears auth cookies. Existing access tokens remain valid until their short expiry, which is the trade-off of stateless verification.',
						],
					},
				],
			},
			{
				heading: 'Role-based access control',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Roles map to explicit permissions in one server-side configuration. Route handlers declare a permission pre-handler, and services apply narrower ownership and location rules after that. Admin and operations manager are global roles; other roles are constrained by assignment or custody.',
						],
					},
					{
						kind: 'table',
						columns: ['Role', 'Typical scope', 'Custody and data capabilities'],
						rows: [
							[
								'`ADMIN`',
								'Global',
								'Employee directory and creation, vehicle creation and company-wide reads, history, QR generation, location management, and all custody actions.',
							],
							[
								'`OPERATIONS_MANAGER`',
								'Global',
								'Read employees and locations; vehicle creation and company-wide reads, history, QR generation, and all custody actions. Cannot create employees.',
							],
							[
								'`WAREHOUSE_EMPLOYEE`',
								'Assigned location',
								'Read vehicles, pending handovers, and custody scoped to the assigned location; dispatch and accept there.',
							],
							[
								'`WORKSHOP_EMPLOYEE`',
								'Assigned location',
								'Same location-scoped flow as warehouse staff, for workshop custody and repair status.',
							],
							[
								'`SHOWROOM_EMPLOYEE`',
								'Assigned location',
								'Location-scoped custody for store and showroom operations.',
							],
							[
								'`RUNNER`',
								'Own custody and assignments',
								'Read vehicles currently held, list own pending requests, accept assigned pickups, scan the assigned destination, and hand custody to that location. Cannot generate QR codes.',
							],
							[
								'`VIEWER`',
								'Assigned location',
								'Read-only access to vehicles and custody for the assigned location, plus locations; no dispatch, acceptance, or QR generation.',
							],
						],
					},
				],
			},
			{
				heading: 'Resource scoping beyond permissions',
				blocks: [
					{
						kind: 'list',
						items: [
							'Vehicle list access resolves to `ALL` for roles with company-wide read permission, `LOCATION` for location-assigned employees, and `CUSTODY` for runners. The data query is filtered by that scope before results are cached or returned.',
							'An employee without an assigned location cannot use location-scoped vehicle or custody access; the service returns `403` rather than silently widening access.',
							"Pending handovers are scoped to the recipient: all for global managers, the assigned location for location staff, and the runner's own employee ID for runners. Filtering is applied by the query builder, not by trusting a client-supplied scope.",
							"Dispatch checks that the source location matches the actor's assigned location unless the actor is a global manager. Pickup checks the exact runner ID. Location receipt checks the assigned destination location unless the actor is a global manager.",
							'Permissions are read from the verified JWT until it expires. A role or location change takes effect for API authorization no later than the next token refresh, not instantly for an already-issued access token.',
						],
					},
				],
			},
			{
				heading: 'QR codes and identifiers',
				blocks: [
					{
						kind: 'list',
						items: [
							'QR payloads are plain opaque UUIDs for vehicles, employees, or locations. They contain no names, phone numbers, registration numbers, secrets, or signed privileges.',
							'Generating QR payloads requires the `qr:read` permission, currently held by admins and operations managers. The vehicle QR endpoint resolves a registration number to its vehicle UUID.',
							'Scanned IDs are trimmed and validated as UUIDs before processing. Dispatch can alternatively resolve a normalized RC number, but the scanned QR path never accepts arbitrary text.',
							"A runner's scanned destination is checked against the destination fixed at dispatch, so a valid QR for another location is not enough to redirect a delivery.",
							'Possession of a sticker still grants nothing without an authenticated session, the right role, the right location scope, and a vehicle in the expected state.',
						],
					},
				],
			},
			{
				heading: 'Validation, transport, and errors',
				blocks: [
					{
						kind: 'list',
						items: [
							'Fastify validates bodies, params, and responses with TypeBox schemas. Shared field schemas standardize values such as registration numbers and tokens across API and clients.',
							'Browser CORS is disabled because production browsers call the same-origin `/api` path proxied by nginx. Native clients do not rely on browser CORS.',
							'Expected client failures return useful messages. Unexpected errors are logged with request context and returned as a generic `500 Internal Server Error` without stack traces; Prisma unique and foreign-key errors are translated into `409` or `400` where the service expects them.',
							'Backend secrets are validated at startup from server-side environment configuration. Public clients receive only public endpoint configuration and never bundle a JWT secret or database credential.',
						],
					},
				],
			},
			{
				heading: 'Not yet in place',
				blocks: [
					{
						kind: 'callout',
						tone: 'warning',
						title: 'Deliberate hardening backlog',
						paragraphs: [
							'The MVP has no login throttling or account lockout, no MFA or SSO, no access-token denylist, and no general-purpose audit log beyond vehicle custody history. These are appropriate next steps before exposing the API to a wider or adversarial production audience.',
						],
					},
				],
			},
		],
	},
	{
		slug: 'operations',
		path: '/architecture/operations',
		navLabel: 'Delivery & operations',
		title: 'Delivery and operations',
		description:
			'How VCM is tested, packaged, migrated, monitored, and served across a single-host Docker Compose deployment and a static Cloudflare Pages site.',
		readingMinutes: 6,
		sections: [
			{
				heading: 'Deployment topology',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The operational stack runs as a small set of containers on one host. PostgreSQL and Redis are private to the Compose network; nginx is the only service publishing ports. The public site is deployed separately as static files and does not share this runtime.',
						],
					},
					{
						kind: 'table',
						columns: ['Component', 'Runtime', 'Operational role'],
						rows: [
							[
								'Public site',
								'Cloudflare Pages static files',
								'Landing page, architecture reference, articles, and download entry points. No API, database, or secrets at runtime.',
							],
							[
								'`nginx`',
								'Container with TLS certificates',
								'Serves the built web SPA and proxies `/api/` to the API container over the private network. Terminates HTTPS on ports 80 and 443.',
							],
							[
								'`api`',
								'Fastify container',
								'Stateless HTTP process on the internal network; waits for database migrations and dependency health before starting.',
							],
							[
								'`migrate`',
								'One-off API image task',
								'Runs committed Prisma migrations before the new API container starts, then exits.',
							],
							[
								'`postgres`',
								'PostgreSQL 17 container',
								'Durable source of truth on a named volume; not exposed outside the Compose network.',
							],
							[
								'`redis`',
								'Redis 8 container with AOF',
								'Cache for list/read models. Data is reconstructible from PostgreSQL, but Redis must be reachable for readiness probes.',
							],
							[
								'`certbot`',
								'Optional helper profile',
								'Issues and renews TLS certificates through the webroot challenge; not started by normal `up`.',
							],
						],
					},
				],
			},
			{
				heading: 'Build and release pipeline',
				blocks: [
					{
						kind: 'steps',
						items: [
							{
								title: 'Continuous integration',
								description:
									'Pull requests and pushes to development or production install with a frozen pnpm lockfile, generate the Prisma client, run Biome checks, typecheck every workspace, run the test suites, and build the web app.',
							},
							{
								title: 'Production verification and images',
								description:
									'A push to production reruns verification, then builds Linux amd64 Docker images for the API and web app, tags both with the exact 40-character Git SHA, and pushes them to GHCR.',
							},
							{
								title: 'Controlled rollout over SSH',
								description:
									'The deploy job validates environment secrets, copies the production Compose file to the host, records the image tag in the protected env file, pulls only application images, and validates the Compose configuration.',
							},
							{
								title: 'Migrate, start, smoke check',
								description:
									'PostgreSQL and Redis are started and awaited, migrations run as a one-off task, then the API and nginx are recreated. The job checks HTTPS `/health` for the API and `/` for the web app on the host before succeeding.',
							},
						],
					},
				],
			},
			{
				heading: 'Configuration and secrets',
				blocks: [
					{
						kind: 'list',
						items: [
							'The API validates its environment at startup: runtime mode, port and host, log level and sampling, database and Redis URLs, Redis timeouts and cooldown, JWT signing secret (minimum 32 characters), access and refresh lifetimes, cookie security, and optional local dummy seeding.',
							'Server secrets (database password, JWT secret, and seed password) stay in container environment configuration. They are never sent to web or mobile bundles or committed to source.',
							'Web builds receive a public API base path (`/api` by default), which nginx proxies. Mobile builds receive only a public API URL. The static site inlines public navigation links at build time.',
							'Production database and cache containers do not publish ports. Only nginx binds host ports 80 and 443.',
						],
					},
				],
			},
			{
				heading: 'Caching and resilience',
				blocks: [
					{
						kind: 'table',
						columns: ['Cached read', 'TTL', 'Behaviour'],
						rows: [
							[
								'Vehicle lists',
								'60 seconds',
								'Scoped, filter-aware keys; invalidated after accepted custody changes and logistics dispatch.',
							],
							[
								'Employee directory',
								'15 minutes',
								'List responses keyed by filters; invalidated when an employee is created.',
							],
							[
								'Current employee profile',
								'6 hours',
								'Per-employee read cache; validated before use and bounded by its TTL.',
							],
							[
								'Locations',
								'6 hours',
								'Single list key; locations change rarely in MVP operations.',
							],
						],
					},
					{
						kind: 'paragraphs',
						paragraphs: [
							'Redis is treated as a cache, not a second source of truth. Cached JSON is parsed and shape-checked before being returned, corrupt entries fall through to PostgreSQL, and cache operations fail fast when Redis is unavailable instead of queueing requests. A cooldown and capped reconnect attempts prevent an outage from turning into a retry storm.',
							'Readiness still reports the service as down when Redis is unreachable, because the dependency is part of the declared runtime contract. PostgreSQL outages also fail readiness.',
						],
					},
				],
			},
			{
				heading: 'Health probes, logs, and shutdown',
				blocks: [
					{
						kind: 'list',
						items: [
							'`GET /live` reports that the process is running and touches no dependencies. `GET /health`, `/ready`, and `/startup` check PostgreSQL and Redis and return `200` when both are up or `503` with a service report otherwise.',
							'The API container health check polls `/health`; nginx waits for the API to become healthy. The API in turn waits for PostgreSQL and Redis health and successful migration completion.',
							'Pino emits structured JSON logs. The app generates a UUID request ID for correlation and logs request failures with status and error context.',
							'On `SIGTERM` or `SIGINT`, the server closes HTTP intake and its database and Redis clients. The production API container allows 15 seconds for graceful shutdown.',
						],
					},
				],
			},
			{
				heading: 'Operational boundaries',
				blocks: [
					{
						kind: 'callout',
						tone: 'note',
						title: 'What this deployment deliberately does not include',
						paragraphs: [
							'There is no Kubernetes, message broker, background worker, metric stack, distributed tracing, or multi-region failover. Logs and health probes are the observability surface today. Those additions should follow concrete load, recovery, or compliance requirements rather than being installed speculatively.',
						],
					},
				],
			},
		],
	},
];

export function getArchitecturePages(): readonly ArchitecturePage[] {
	return pages;
}

export function getArchitectureOverview(): ArchitecturePage {
	const overview = pages[0];
	if (!overview) {
		throw new Error('Architecture content must include an overview page.');
	}
	return overview;
}

export function getArchitectureDetailPages(): readonly ArchitecturePage[] {
	return pages.slice(1);
}

export function getArchitecturePage(slug: string): ArchitecturePage | undefined {
	return pages.find((page) => page.slug === slug);
}

export function getArchitectureNeighbors(slug: string): {
	previous?: ArchitecturePage;
	next?: ArchitecturePage;
} {
	const index = pages.findIndex((page) => page.slug === slug);
	if (index === -1) {
		return {};
	}
	return {
		previous: pages[index - 1],
		next: pages[index + 1],
	};
}
