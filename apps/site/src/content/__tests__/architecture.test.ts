import { describe, expect, it } from 'vitest';

import {
	getArchitectureDetailPages,
	getArchitectureNeighbors,
	getArchitectureOverview,
	getArchitecturePage,
	getArchitecturePages,
} from '@/content/architecture';
import { getArticles } from '@/content/articles';
import type { DocumentBlock } from '@/content/document';
import { validateDocumentSections } from './document-validation';

const KEBAB_CASE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function getKnownRoutes(): ReadonlySet<string> {
	const routes = new Set(['/', '/articles', '/download']);
	for (const article of getArticles()) {
		routes.add(`/articles/${article.slug}`);
	}
	for (const page of getArchitecturePages()) {
		routes.add(page.path);
	}
	return routes;
}

describe('architecture content', () => {
	it('exposes unique slugs and paths with an overview first', () => {
		const pages = getArchitecturePages();
		expect(pages.length).toBeGreaterThanOrEqual(5);
		expect(getArchitectureOverview().path).toBe('/architecture');

		const slugs = pages.map((page) => page.slug);
		expect(new Set(slugs).size).toBe(slugs.length);
		const paths = pages.map((page) => page.path);
		expect(new Set(paths).size).toBe(paths.length);

		for (const page of pages) {
			expect(page.slug).toMatch(KEBAB_CASE_SLUG_PATTERN);
			if (page.slug === 'overview') {
				expect(page.path).toBe('/architecture');
			} else {
				expect(page.path).toBe(`/architecture/${page.slug}`);
			}
			expect(page.navLabel.trim().length).toBeGreaterThan(0);
			expect(page.title.trim().length).toBeGreaterThan(0);
			expect(page.description.trim().length).toBeGreaterThan(0);
			expect(page.readingMinutes).toBeGreaterThan(0);
		}
	});

	it('fills every architecture page with valid rich content', () => {
		const knownRoutes = getKnownRoutes();
		for (const page of getArchitecturePages()) {
			validateDocumentSections(page.sections, knownRoutes);
		}
	});

	it('includes diagrams, tables, steps, callouts, lists, and internal links', () => {
		const kinds = new Set<DocumentBlock['kind']>();
		for (const page of getArchitecturePages()) {
			for (const section of page.sections) {
				for (const block of section.blocks) {
					kinds.add(block.kind);
				}
			}
		}
		for (const expected of [
			'paragraphs',
			'list',
			'steps',
			'table',
			'callout',
			'diagram',
			'links',
		]) {
			expect(kinds.has(expected as DocumentBlock['kind'])).toBe(true);
		}
	});

	it('resolves detail pages and sequential neighbors', () => {
		const detailPages = getArchitectureDetailPages();
		expect(detailPages.some((page) => page.slug === 'overview')).toBe(false);
		expect(getArchitecturePage('overview')).toBe(getArchitectureOverview());
		expect(getArchitecturePage('does-not-exist')).toBeUndefined();

		const overviewNeighbors = getArchitectureNeighbors('overview');
		expect(overviewNeighbors.previous).toBeUndefined();
		expect(overviewNeighbors.next).toBe(detailPages[0]);

		const lastPage = getArchitecturePages().at(-1);
		expect(lastPage).toBeDefined();
		if (lastPage) {
			expect(getArchitectureNeighbors(lastPage.slug).next).toBeUndefined();
		}
	});
});
