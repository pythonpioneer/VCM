import type { DocumentSection } from '@/content/document';

export interface Article {
	slug: string;
	title: string;
	summary: string;
	section: string;
	publishedAt: string;
	readingMinutes: number;
	takeaways: readonly string[];
	sections: readonly DocumentSection[];
}

const articles: readonly Article[] = [
	{
		slug: 'server-side-vehicle-custody',
		title: 'Why I moved vehicle custody to the server',
		summary:
			'When custody lives in spreadsheets and chat messages, nobody can answer where a vehicle is with confidence. I made the backend the only authority.',
		section: 'Architecture',
		publishedAt: '2026-12-27',
		readingMinutes: 5,
		takeaways: [
			'Clients request transitions; only the backend decides whether a transition is valid.',
			'Current custodian, location, and status change exclusively through an accepted handover.',
			'Business rules live in server services and state changes commit inside PostgreSQL transactions.',
		],
		sections: [
			{
				heading: 'Custody is a state machine, not a message',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'In a manual vehicle operation, the answer to "where is this bike?" is spread across a register, a phone call, and whoever remembers the last handoff. Two people can believe they are responsible for the same vehicle, and nobody notices until it goes missing.',
							'I wanted the opposite property: a vehicle has exactly one recorded custodian and one operational location, and those fields change only when a complete handoff succeeds. That is a state machine, so I put the state machine on the server.',
						],
					},
				],
			},
			{
				heading: 'Every scan is a request, not an edit',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The mobile and web clients never write custody fields directly. A scan becomes an API call such as "accept this handover for this vehicle", and the backend resolves the current vehicle, checks the signed-in employee, verifies the request is still alive, and then updates state.',
							'This is the decision that makes the rest of the system simple. Both clients share the same endpoints and see the same state, and a bug in one screen cannot corrupt custody because the screen has no authority to set it.',
						],
					},
				],
			},
			{
				heading: 'The database is the source of truth',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'PostgreSQL stores vehicles, handovers, immutable movements, and status history. A vehicle handover is the only path that updates currentLocationId, currentCustodianId, and status. The service validates roles, locations, and workflow steps before writing, and a transaction makes the state change and its history inseparable.',
							'Conditional updates in the data access layer make concurrent acceptance deterministic instead of last-write-wins. The handover claim matches only a row that is still pending, and the vehicle update matches the expected source custody, so a race ends in a conflict rather than two custodians.',
						],
					},
					{
						kind: 'callout',
						tone: 'warning',
						title: 'Database constraints are a next step, not a current claim',
						paragraphs: [
							'The current migrations define unique identifiers and relations, but not PostgreSQL CHECK constraints for custody shape or partial unique indexes for pending handovers. Services enforce those invariants today; promoting them into database constraints would add defence in depth.',
						],
					},
				],
			},
			{
				heading: 'What server-side tracking actually buys',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Inventory views can query the current state directly instead of reconciling ten conflicting updates. History endpoints can reconstruct how a vehicle reached a location. Unknown states return explicit conflicts instead of silently overwriting the last known location.',
							'It also made offline support an honest non-goal for this MVP. If connectivity is missing, the scan waits. I would rather reject a request than accept a custody change the server cannot validate.',
						],
					},
					{
						kind: 'links',
						title: 'Architecture reference',
						items: [
							{
								href: '/architecture',
								label: 'Architecture overview',
								description: 'Containers, request flow, and design principles.',
							},
							{
								href: '/architecture/domain',
								label: 'Domain model and invariants',
								description:
									'How current custody and immutable history fit together.',
							},
							{
								href: '/architecture/workflows',
								label: 'Custody handover workflows',
								description: 'Runner and logistics paths, expiry, and concurrency.',
							},
						],
					},
				],
			},
		],
	},
	{
		slug: 'one-vehicle-one-custodian',
		title: 'One vehicle, one custodian: enforcing custody in the handover transaction',
		summary:
			'Application checks are not enough when two phones scan the same code at the same moment. Conditional updates and transactions keep custody deterministic.',
		section: 'Engineering',
		publishedAt: '2026-12-21',
		readingMinutes: 6,
		takeaways: [
			'Custody shape and runner availability are validated by the service inside one database transaction.',
			'Conditional updates make concurrent accepts deterministic instead of last-write-wins.',
			'Custody updates, movements, and status history commit in one transaction or not at all.',
		],
		sections: [
			{
				heading: 'Two custodians is worse than no custodian',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The failure mode I worried about most is a double acceptance: a runner and a location employee, or two employees, both believing a vehicle was handed to them. With spreadsheets that is a typo. In a live operations system it is an operational dispute.',
							'I treat custody as an at-most-one invariant. A vehicle is held by a location or by an employee, never both. While a runner is caring for a vehicle, currentCustodianId is set and currentLocationId is empty. When a location has accepted it, the reverse is true.',
						],
					},
				],
			},
			{
				heading: 'Guards where races actually happen',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The schema has unique indexes for vehicle identifiers, employee identifiers, and one movement per handover. The custody rules themselves are enforced in the service and data access layer inside a transaction:',
						],
					},
					{
						kind: 'table',
						columns: ['Race or mistake', 'Guard'],
						rows: [
							[
								'Two people accept the same handover',
								'The acceptance transaction updates only a row that is still `PENDING` and unexpired. One caller claims it; the other matches zero rows and receives `409 Conflict`.',
							],
							[
								'Custody changes after dispatch',
								'The vehicle update matches the expected source location or employee custodian in its `WHERE` clause, so a stale write aborts the transaction.',
							],
							[
								'A runner tries to hold two vehicles',
								'Dispatch and acceptance check existing runner custody inside the transaction and reject the second vehicle.',
							],
							[
								'Two live pending handovers for one vehicle',
								'Dispatch expires stale requests for the vehicle and rejects creating another while a live pending row exists. A partial unique index is not yet in the current migrations.',
							],
						],
					},
					{
						kind: 'callout',
						tone: 'warning',
						title: 'Not every rule is a database constraint yet',
						paragraphs: [
							'The current migrations do not include PostgreSQL CHECK constraints for custody shape or partial unique indexes for pending handovers and runner custody. Those rules rely on the service transaction plus conditional updates today; adding database constraints is a sensible hardening step.',
						],
					},
				],
			},
			{
				heading: 'Conditional updates beat read-then-write',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Inside the acceptance transaction, I do not read a pending handover and then blindly update it. I claim it with a conditional update that only matches while its status is still PENDING. If two requests race, one update affects a row and the other affects zero rows, so the second caller receives a conflict.',
							'The same pattern protects the vehicle row. The update includes the expected current location or custodian in its WHERE clause. If custody changed between the earlier read and the write, the update matches nothing, the transaction aborts, and no movement record is written.',
						],
					},
					{
						kind: 'code',
						language: 'typescript',
						code: `// Simplified from the acceptance transaction: only one caller can claim the row.
const claimed = await tx.vehicleHandover.updateMany({
  where: { id: pending.id, status: HandoverStatus.PENDING },
  data: {
    status: HandoverStatus.ACCEPTED,
    respondedById: auth.employeeId,
    respondedAt: now,
  },
});
if (claimed.count !== 1) {
  throw new HttpError(StatusCode.CONFLICT, 'Handover is no longer pending');
}`,
						caption:
							'Prisma updateMany compiles to a single conditional UPDATE; a count of zero means another request won or the state changed.',
					},
				],
			},
			{
				heading: 'One transaction, one complete story',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The custody update, the immutable movement snapshot, the status transition entry, and the handover response are written in the same database transaction. There is no window where a vehicle moved but history says otherwise, or where history was recorded for a change that rolled back.',
							'When a write fails, Prisma constraint errors are translated into meaningful HTTP errors such as 409 Conflict. Callers get an actionable answer without any partial state left behind.',
						],
					},
					{
						kind: 'links',
						title: 'Related architecture',
						items: [
							{
								href: '/architecture/domain',
								label: 'Domain model and invariants',
								description:
									'Custody representation and the guards behind each rule.',
							},
							{
								href: '/architecture/workflows',
								label: 'Custody handover workflows',
								description: 'Acceptance, expiry, and failure semantics.',
							},
						],
					},
				],
			},
		],
	},
	{
		slug: 'qr-proves-participation-not-permission',
		title: 'QR proves participation, not permission',
		summary:
			'A scanned code should identify a participant in a handoff, never act as a password. I kept QR payloads opaque and left every authorization decision on the server.',
		section: 'Security',
		publishedAt: '2026-12-14',
		readingMinutes: 4,
		takeaways: [
			'QR payloads contain only entity UUIDs, never personal or vehicle details.',
			'Authentication, role permissions, and location scope are checked on every request.',
			'Being able to scan a code never grants the right to act on it.',
		],
		sections: [
			{
				heading: 'What the QR actually contains',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'I kept the payload deliberately boring: a UUID for the vehicle, employee, or location. There is no registration number, no employee name, and no signed token embedded in the square. If someone photographs a label, they learn an identifier, not a secret and not a permission.',
							'That also made the codes stable. The database does not need a separate QR column, and rotating or regenerating a code is just reprinting the same identifier. For printed vehicle labels, admins and operations managers generate the code from the registration number through a permission-gated endpoint, while the encoded value remains the vehicle UUID that custody scans already understand.',
						],
					},
					{
						kind: 'list',
						items: [
							'Included: one opaque entity UUID for a vehicle, employee, or location.',
							'Not included: names, phone numbers, registration numbers, signed tokens, or permissions.',
							'Resolved server-side: scanning is only a lookup step before authentication, authorization, and state checks.',
						],
					},
				],
			},
			{
				heading: 'Possession is not authorization',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Scanning a code produces a request. The request still needs a valid signed-in employee, and the backend evaluates permissions for that employee role before doing anything. A warehouse employee can dispatch a vehicle only from the location assigned to them. Only the runner named on a pickup request can accept it, and the admin cannot impersonate a runner to bypass that.',
							'Location recipients work the same way: staff can accept a delivery only for their assigned location, while operations managers may act across locations. These checks live behind reusable authentication and authorization hooks so routes stay thin and no handler forgets them.',
						],
					},
				],
			},
			{
				heading: 'The code marks who was there',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Each scan contributes evidence to the handoff record: which employee initiated it, which runner was selected, which location QR the runner scanned on arrival, and which employee accepted the vehicle. Combined with server timestamps, that gives the history real accountability.',
							'Because the server resolves identifiers and validates transitions, a shared screenshot of a QR code is useless without an authorized session and a vehicle that is actually in the right state.',
						],
					},
					{
						kind: 'links',
						title: 'Security reference',
						items: [
							{
								href: '/architecture/security',
								label: 'Security and access control',
								description: 'Sessions, RBAC, resource scoping, and QR rules.',
							},
							{
								href: '/architecture/workflows',
								label: 'Custody handover workflows',
								description: 'Where recipient and destination checks run.',
							},
						],
					},
				],
			},
		],
	},
	{
		slug: 'append-only-movement-history',
		title: 'Why I made movement history append-only',
		summary:
			'Current state tells an operator where a vehicle is. History explains how it got there. I separated the two and made the second one immutable.',
		section: 'Engineering',
		publishedAt: '2026-12-07',
		readingMinutes: 5,
		takeaways: [
			'Mutable current state and immutable history are stored separately.',
			'Completed movements, status changes, and every handover attempt remain queryable.',
			'History is written transactionally alongside the state it describes.',
		],
		sections: [
			{
				heading: 'Current state and history answer different questions',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The vehicle table answers "who has this bike right now?". It is intentionally small and mutable: location, custodian, status. If history only lived there, every handoff would erase the previous one.',
							'So I added separate tables. VehicleMovement is a snapshot written when custody actually changes. VehicleStatusHistory records each lifecycle transition. VehicleHandover keeps the request itself, including attempts that never completed. Nothing in those tables is updated in place.',
						],
					},
					{
						kind: 'table',
						columns: ['Record', 'What it stores', 'Mutability'],
						rows: [
							[
								'`Vehicle`',
								'Current status, location, and custodian',
								'Updated by accepted handovers and lifecycle changes',
							],
							[
								'`VehicleHandover`',
								'Dispatch and dropoff requests, including expired attempts',
								'Status moves from `PENDING` to `ACCEPTED` or `EXPIRED`',
							],
							[
								'`VehicleMovement`',
								'Immutable snapshot of an accepted custody change',
								'Append-only; one row per accepted handover',
							],
							[
								'`VehicleStatusHistory`',
								'Lifecycle status before and after a transition',
								'Append-only',
							],
						],
					},
				],
			},
			{
				heading: 'Handovers keep attempts, not just successes',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'A dispatch that expires should be visible, because it explains why a vehicle stayed where it was. A pending request is stored with its source, target, medium, initiator, and expiry. If the recipient accepts, the handover is marked accepted and a movement is created from it.',
							'Each accepted handover produces exactly one movement because `VehicleMovement.handoverId` is unique. The service also prevents a vehicle from having more than one live pending handover, so accepted or expired rows in history never block future transfers. Expired requests are marked as such during acceptance or when a later dispatch or dropoff cleans up stale requests for the same vehicle.',
						],
					},
				],
			},
			{
				heading: 'History commits with the change',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'History is only trustworthy if it cannot drift from state. The acceptance transaction writes the vehicle custody update, the movement row, the status row, and the handover update together. If any step fails because the state changed concurrently, the whole transaction rolls back.',
							'A movement stores who initiated the handoff, who accepted it, the transport medium, the logistics vehicle number when relevant, and the source and destination custody. That snapshot stays accurate even if an employee later changes roles or a location is renamed.',
						],
					},
				],
			},
			{
				heading: 'Reading the trail',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Operations managers and admins can request a vehicle history by vehicle id or registration number. The response includes the vehicle summary, all movements, status changes, and handover attempts ordered newest first. They are the roles with the VEHICLE_READ_HISTORY permission; other employees only see inventory scoped to their location.',
							'I chose a read-only history endpoint on purpose. If corrections are ever needed, they should append a new record with context, not rewrite what the system recorded at the time.',
						],
					},
					{
						kind: 'links',
						title: 'Related architecture',
						items: [
							{
								href: '/architecture/domain',
								label: 'Domain model and invariants',
								description: 'Entities, lifecycle states, and append-only history.',
							},
							{
								href: '/architecture/workflows',
								label: 'Custody handover workflows',
								description: 'Where movement snapshots are written.',
							},
						],
					},
				],
			},
		],
	},
	{
		slug: 'ten-minute-acceptance-window',
		title: 'The 10-minute acceptance window',
		summary:
			'Pending handoffs expire so a forgotten scan cannot freeze a vehicle. I designed expiry to be deterministic, visible in history, and invisible to unauthorized callers.',
		section: 'Operations',
		publishedAt: '2026-11-30',
		readingMinutes: 5,
		takeaways: [
			'A pending handover is a short-lived reservation that never changes custody by itself.',
			'Expiry is evaluated on the server and persisted before returning 410 Gone.',
			'Logistics-service handovers intentionally do not expire.',
		],
		sections: [
			{
				heading: 'A pending handoff is a reservation, not a transfer',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Dispatching a vehicle creates a pending handover with a ten-minute expiry for runner flows. The vehicle does not move at dispatch time. Its custodian and location remain untouched until the recipient scans the vehicle QR and the server accepts the handover.',
							'While pending, the handover service prevents duplicate work: it rejects another live request for the same vehicle and blocks a runner from holding two vehicles or receiving overlapping live requests. The ten-minute window keeps that reservation from lasting forever.',
						],
					},
				],
			},
			{
				heading: 'Expiry is server-side and deterministic',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'I used a single constant for the runner acceptance window. When an acceptance request arrives, the server first authorizes the caller and then checks the expiry timestamp against the current time. If the request has timed out, the transaction marks it EXPIRED and persists that outcome before responding with 410 Gone.',
							'Authorization runs before timeout handling on purpose, so an unrelated employee cannot probe whether a vehicle has a pending request. Stale pending rows are also expired when a new dispatch or runner dropoff is initiated for the same vehicle, and pending list endpoints hide requests that are already past their deadline.',
						],
					},
					{
						kind: 'steps',
						items: [
							{
								title: 'Authorize the caller',
								description:
									'Route permissions and recipient checks run first, so unrelated employees cannot probe pending handovers.',
							},
							{
								title: 'Check the expiry timestamp',
								description:
									'If `expiresAt` is at or before the current time, mark the request `EXPIRED` and commit that outcome.',
							},
							{
								title: 'Return 410 Gone',
								description:
									'The initiator must start again and custody is untouched. The expired attempt remains in handover history.',
							},
							{
								title: 'Otherwise claim and complete',
								description:
									'Conditional updates claim the handover, update custody, and write movement and status history in one transaction.',
							},
						],
					},
				],
			},
			{
				heading: 'Why not let the client decide',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Client-side countdowns are useful for operators, and both the web and mobile custody screens show them. But a phone clock can be wrong, a tab can stay open, and a request can arrive just after the countdown reaches zero. Only the server decides whether a handover is still acceptable.',
							'Making expiry explicit also keeps the audit trail honest. An expired request remains in history with its original timestamps, so anyone reviewing the vehicle can see that a transfer was attempted and lapsed rather than assuming nothing happened.',
						],
					},
				],
			},
			{
				heading: 'The exception: logistics partners',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'External logistics moves do not have a recipient scanning within a few minutes, so forcing an expiry would create false failures. Logistics handovers store a null expiry, immediately mark the vehicle as in transit with a status-history entry, and wait for destination staff to accept by scanning the vehicle QR.',
						],
					},
					{
						kind: 'callout',
						tone: 'note',
						title: 'Expiry cleanup is lazy',
						paragraphs: [
							'There is no background expiry worker. A stale `PENDING` row becomes `EXPIRED` when a recipient tries to accept it or when a later dispatch or dropoff cleans up stale requests for the same vehicle. The server always compares the timestamp before accepting, so a stale row can never authorize a transfer.',
						],
					},
					{
						kind: 'links',
						title: 'Related architecture',
						items: [
							{
								href: '/architecture/workflows',
								label: 'Custody handover workflows',
								description:
									'Expiry, concurrency, and failure semantics in detail.',
							},
							{
								href: '/architecture/operations',
								label: 'Delivery and operations',
								description: 'Runtime boundaries and health checks.',
							},
						],
					},
				],
			},
		],
	},
	{
		slug: 'runner-vs-logistics-service',
		title: 'Two ways to move a vehicle: runners and logistics partners',
		summary:
			'Some vehicles move with an employee carrying custody; others move with a logistics service. I modelled both as one handover table with a transport medium rather than two parallel systems.',
		section: 'Product',
		publishedAt: '2026-11-22',
		readingMinutes: 5,
		takeaways: [
			'Runner and logistics-service moves share one handover model and one history trail.',
			'Runner custody moves to a person; logistics moves the vehicle into transit immediately.',
			'The transport medium is recorded on both the handover and the immutable movement.',
		],
		sections: [
			{
				heading: 'One workflow does not fit every move',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'When an in-house runner moves a bike between a warehouse and a store, custody passes through that person in two scans. When a third-party logistics vehicle picks it up, there is no in-app runner to accept. I needed both flows without inventing a second custody system.',
							'I added a medium to the handover: RUNNER or LOGISTIC_SERVICE. Every other part of the flow, including permissions, destination checks, status mapping, movement snapshots, and history reads, stays shared.',
						],
					},
					{
						kind: 'table',
						columns: ['Step', 'Runner', 'Logistics service'],
						rows: [
							[
								'Dispatch',
								'`PENDING` request with a 10-minute expiry; vehicle state is unchanged',
								'`PENDING` request with no expiry; vehicle immediately becomes `IN_TRANSIT` at the source location',
							],
							[
								'Pickup',
								'Assigned runner scans the vehicle QR and takes employee custody',
								'No pickup scan',
							],
							[
								'Arrival / dropoff',
								'Runner scans the assigned destination QR; destination staff accept with a vehicle scan',
								'Destination staff scan the vehicle QR to accept',
							],
							[
								'Movement snapshot',
								'Recorded on acceptance with medium `RUNNER`',
								'Recorded on acceptance with medium `LOGISTIC_SERVICE` and the vehicle number',
							],
						],
					},
				],
			},
			{
				heading: 'The runner path',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The location handler scans the vehicle and selects a runner and destination. The runner then scans the vehicle QR within ten minutes to accept; at that moment custody moves to the runner, the vehicle becomes IN_TRANSIT, and a movement is recorded.',
							'On arrival, the runner scans the destination location QR. The server verifies it matches the destination chosen at dispatch and creates a pending dropoff. Destination staff scan the vehicle QR to accept, which moves custody to the location and derives the new lifecycle status from the location type: inventory at a yard, warehouse, or store, under repair at a workshop, and procured at a procurement point.',
						],
					},
				],
			},
			{
				heading: 'The logistics-service path',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'The handler chooses logistics service instead of a runner and records the external vehicle number. There is no pickup scan and no expiry. Creating the handover immediately moves the vehicle to IN_TRANSIT and writes a status-history row, while the pending handover stays targeted at the destination location.',
							'When the vehicle arrives, destination staff scan its QR. The acceptance transaction closes the handover, assigns custody to the location, writes the movement with the logistics vehicle number, and records the new status.',
						],
					},
				],
			},
			{
				heading: 'Why one model wins',
				blocks: [
					{
						kind: 'paragraphs',
						paragraphs: [
							'Two tables would have duplicated destination validation, status mapping, concurrency guards, and history queries. With one model, the movement timeline looks the same for both transport modes, and the medium plus external vehicle number are preserved as immutable facts.',
							'The service keeps the distinction clean: logistics dispatch requires a non-empty vehicle number, runner handovers never record one, and shared status mapping rejects customer destinations because sales are outside this MVP.',
						],
					},
					{
						kind: 'links',
						title: 'Related architecture',
						items: [
							{
								href: '/architecture/workflows',
								label: 'Custody handover workflows',
								description: 'Both transport modes end to end.',
							},
							{
								href: '/architecture/domain',
								label: 'Domain model and invariants',
								description: 'One handover entity and its history records.',
							},
						],
					},
				],
			},
		],
	},
];

export function getArticles(): readonly Article[] {
	return [...articles].sort((left, right) => right.publishedAt.localeCompare(left.publishedAt));
}

export function getArticleBySlug(slug: string): Article | undefined {
	return articles.find((article) => article.slug === slug);
}
