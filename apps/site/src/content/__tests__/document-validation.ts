import { expect } from 'vitest';

import type { DocumentSection } from '@/content/document';
import { toHeadingId } from '@/lib/content';

const DIAGRAM_IDS = new Set(['system-map', 'handover-lifecycle']);

/**
 * Shared content-model checks used by both architecture and article tests.
 * Keeps structural and internal-link regressions out of static exports.
 */
export function validateDocumentSections(
	sections: readonly DocumentSection[],
	knownRoutes: ReadonlySet<string>,
): void {
	expect(sections.length).toBeGreaterThanOrEqual(3);
	const headingIds = sections.map((section) => toHeadingId(section.heading));
	expect(new Set(headingIds).size).toBe(headingIds.length);

	for (const section of sections) {
		expect(section.heading.trim().length).toBeGreaterThan(0);
		expect(section.blocks.length).toBeGreaterThan(0);

		for (const block of section.blocks) {
			switch (block.kind) {
				case 'paragraphs':
					expect(block.paragraphs.length).toBeGreaterThan(0);
					for (const paragraph of block.paragraphs) {
						expect(paragraph.trim().length).toBeGreaterThan(0);
					}
					break;
				case 'list':
					expect(block.items.length).toBeGreaterThan(0);
					for (const item of block.items) {
						expect(item.trim().length).toBeGreaterThan(0);
					}
					break;
				case 'steps':
					expect(block.items.length).toBeGreaterThan(0);
					for (const step of block.items) {
						expect(step.title.trim().length).toBeGreaterThan(0);
						expect(step.description.trim().length).toBeGreaterThan(0);
					}
					break;
				case 'table':
					expect(block.columns.length).toBeGreaterThanOrEqual(2);
					expect(block.columns.every((column) => column.trim().length > 0)).toBe(true);
					expect(block.rows.length).toBeGreaterThan(0);
					for (const row of block.rows) {
						expect(row).toHaveLength(block.columns.length);
						expect(row.every((cell) => cell.trim().length > 0)).toBe(true);
					}
					break;
				case 'callout':
					expect(['note', 'warning']).toContain(block.tone);
					expect(block.title.trim().length).toBeGreaterThan(0);
					expect(block.paragraphs.length).toBeGreaterThan(0);
					for (const paragraph of block.paragraphs) {
						expect(paragraph.trim().length).toBeGreaterThan(0);
					}
					break;
				case 'code':
					expect(block.language.trim().length).toBeGreaterThan(0);
					expect(block.code.trim().length).toBeGreaterThan(0);
					break;
				case 'diagram':
					expect(DIAGRAM_IDS.has(block.diagram)).toBe(true);
					expect(block.caption.trim().length).toBeGreaterThan(0);
					break;
				case 'links':
					expect(block.items.length).toBeGreaterThan(0);
					for (const item of block.items) {
						expect(item.label.trim().length).toBeGreaterThan(0);
						expect(item.href.trim().length).toBeGreaterThan(0);
						if (item.href.startsWith('https://')) {
							continue;
						}
						expect(item.href.startsWith('/')).toBe(true);
						expect(knownRoutes.has(item.href)).toBe(true);
					}
					break;
				default: {
					const exhaustive: never = block;
					throw new Error(`Unknown block kind: ${String(exhaustive)}`);
				}
			}
		}
	}
}
