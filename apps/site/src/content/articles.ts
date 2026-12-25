export interface ArticleSection {
	heading: string;
	paragraphs: readonly string[];
}

export interface Article {
	slug: string;
	title: string;
	summary: string;
	section: string;
	publishedAt: string;
	readingMinutes: number;
	sections: readonly ArticleSection[];
}

const articles: readonly Article[] = [
	{
		slug: 'qr-verified-custody-handoffs',
		title: 'Designing QR-verified custody handoffs',
		summary:
			'How scanning the vehicle, the handler, and the transporter creates a clear chain of custody without slowing down yard operations.',
		section: 'Operations',
		publishedAt: '2026-11-18',
		readingMinutes: 4,
		sections: [
			{
				heading: 'Custody is a sequence, not a checkbox',
				paragraphs: [
					'A vehicle handoff involves more than moving a key. The person releasing the vehicle, the person taking it, and the destination all need to agree on what changed and when.',
					'VCM models each handoff as an explicit transfer. The current custodian initiates the transfer, the receiving custodian accepts it, and the vehicle state changes only after both sides are verified.',
				],
			},
			{
				heading: 'Every participant proves participation with a scan',
				paragraphs: [
					'The releasing handler scans the vehicle QR code and the transporter QR code to open an outward request. The transporter then scans the vehicle to accept custody.',
					'Time-boxing acceptance keeps vehicles from sitting in an ambiguous state between two people. If the transporter does not accept within the configured window, the request can be rejected or cancelled cleanly.',
				],
			},
			{
				heading: 'Arrival closes the loop',
				paragraphs: [
					'At the destination, the receiving handler scans the vehicle and confirms delivery. Only then does VCM record the new location, custodian, lifecycle status, and movement history entry.',
					'This approach works for yards, warehouses, workshops, stores, and customer deliveries without hardcoding a single workflow.',
				],
			},
		],
	},
	{
		slug: 'why-movement-history-is-append-only',
		title: 'Why vehicle movement history should be append-only',
		summary:
			'Operational trust depends on being able to reconstruct what happened to a vehicle, even when a transfer is later corrected or rejected.',
		section: 'Engineering',
		publishedAt: '2026-12-02',
		readingMinutes: 5,
		sections: [
			{
				heading: 'Current state and history answer different questions',
				paragraphs: [
					'Current state tells an operator where a vehicle is right now. History explains how it got there. Overwriting one to simplify the other makes disputes and audits harder to resolve.',
					'VCM keeps the live custody record separate from immutable movement and custody history records. Corrections add context instead of erasing what actually happened.',
				],
			},
			{
				heading: 'Transactions keep state and history consistent',
				paragraphs: [
					'A custody transfer touches the vehicle, the active custody record, the transfer record, and the movement history. If those writes happen separately, a failure can leave the vehicle with two custodians or none.',
					'The transfer operation runs as a single database transaction with guards against concurrent requests. A retry either finds the completed transfer or is rejected as a conflict.',
				],
			},
			{
				heading: 'Rejections are operational data too',
				paragraphs: [
					'When a transfer is rejected or expires, recording that outcome is as important as recording a successful handoff. Operators can see why a vehicle stayed at a location and who was expected to move it.',
					'Keeping rejected and cancelled transfers alongside completed movements gives teams a complete timeline without weakening the invariant that a vehicle has at most one active custodian.',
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
