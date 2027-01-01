const NON_ALPHANUMERIC_PATTERN = /[^a-z0-9]+/g;
const EDGE_HYPHENS_PATTERN = /^-+|-+$/g;

/**
 * Produces stable, URL-safe heading anchors. Content is ASCII today, but
 * normalizing diacritics keeps future headings from collapsing to empty IDs.
 */
export function toHeadingId(text: string): string {
	const normalized = text
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(NON_ALPHANUMERIC_PATTERN, '-')
		.replace(EDGE_HYPHENS_PATTERN, '');
	return normalized || 'section';
}
