import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { ArchitectureDiagram } from '@/components/architecture-diagram';
import { DocumentBlocks } from '@/components/document-blocks';
import type { DocumentBlock } from '@/content/document';

describe('DocumentBlocks rendered markup', () => {
	it('renders rich blocks with accessible structure and escaped inline text', () => {
		const blocks: readonly DocumentBlock[] = [
			{
				kind: 'paragraphs',
				paragraphs: ['**Authority** uses `Vehicle` rows and stays <script> safe.'],
			},
			{
				kind: 'table',
				columns: ['Rule', 'Guard'],
				rows: [['One custodian', 'Conditional update']],
				caption: 'Custody guards',
			},
			{
				kind: 'callout',
				tone: 'warning',
				title: 'Hardening note',
				paragraphs: ['Add a partial unique index.'],
			},
			{
				kind: 'code',
				language: 'typescript',
				code: 'const claimed = true;',
				caption: 'Claim example',
			},
			{
				kind: 'diagram',
				diagram: 'system-map',
				caption: 'Runtime containers',
			},
			{
				kind: 'links',
				title: 'Related',
				items: [
					{
						href: '/architecture/domain',
						label: 'Domain model',
						description: 'Invariants and history.',
					},
				],
			},
		];

		const html = renderToStaticMarkup(createElement(DocumentBlocks, { blocks }));

		expect(html).toContain('<strong class="font-semibold text-ink">Authority</strong>');
		expect(html).toContain('<code class="rounded bg-surface-soft');
		expect(html).toContain('&lt;script&gt;');
		expect(html).not.toContain('<script>');
		expect(html).toContain('aria-label="Custody guards"');
		expect(html).toContain('<th scope="col"');
		expect(html).toContain('role="note"');
		expect(html).toContain('aria-label="typescript code example"');
		expect(html).toContain('<code class="language-typescript">');
		expect(html).toContain('aria-label="Architecture diagram"');
		expect(html).toContain('role="img"');
		expect(html).toContain('href="/architecture/domain"');
	});

	it('renders both diagrams with accessible titles and descriptions', () => {
		const systemMap = renderToStaticMarkup(
			createElement(ArchitectureDiagram, { diagram: 'system-map' }),
		);
		expect(systemMap).toContain('aria-labelledby="system-map-title system-map-desc"');
		expect(systemMap).toContain('<title id="system-map-title">VCM system map</title>');
		expect(systemMap).toContain('<desc id="system-map-desc">');

		const lifecycle = renderToStaticMarkup(
			createElement(ArchitectureDiagram, { diagram: 'handover-lifecycle' }),
		);
		expect(lifecycle).toContain(
			'aria-labelledby="handover-diagram-title handover-diagram-desc"',
		);
		expect(lifecycle).toContain('<title id="handover-diagram-title">');
		expect(lifecycle).toContain('<desc id="handover-diagram-desc">');
	});
});
