import { describe, expect, it } from 'vitest';

import { getArchitecturePages } from '@/content/architecture';
import { getArticleBySlug, getArticles } from '@/content/articles';
import type { DocumentBlock } from '@/content/document';
import { decisions } from '@/content/home';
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

function collectBlockKinds(articleBlocks: readonly DocumentBlock[]): Set<DocumentBlock['kind']> {
	return new Set(articleBlocks.map((block) => block.kind));
}

describe('articles', () => {
	it('exposes unique kebab-case slugs sorted newest first', () => {
		const articles = getArticles();
		expect(articles.length).toBeGreaterThanOrEqual(6);

		const slugs = articles.map((article) => article.slug);
		expect(new Set(slugs).size).toBe(slugs.length);
		for (const slug of slugs) {
			expect(slug).toMatch(KEBAB_CASE_SLUG_PATTERN);
		}

		const dates = articles.map((article) => article.publishedAt);
		expect(dates).toEqual([...dates].sort((left, right) => right.localeCompare(left)));
	});

	it('fills every article with complete, valid rich content', () => {
		const knownRoutes = getKnownRoutes();
		for (const article of getArticles()) {
			expect(article.title.trim().length).toBeGreaterThan(0);
			expect(article.summary.trim().length).toBeGreaterThan(0);
			expect(article.section.trim().length).toBeGreaterThan(0);
			expect(article.readingMinutes).toBeGreaterThan(0);
			expect(Number.isNaN(Date.parse(article.publishedAt))).toBe(false);
			expect(article.takeaways.length).toBeGreaterThanOrEqual(2);
			for (const takeaway of article.takeaways) {
				expect(takeaway.trim().length).toBeGreaterThan(0);
			}

			validateDocumentSections(article.sections, knownRoutes);
		}
	});

	it('uses the rich block types across articles', () => {
		const kinds = new Set<DocumentBlock['kind']>();
		for (const article of getArticles()) {
			for (const section of article.sections) {
				for (const kind of collectBlockKinds(section.blocks)) {
					kinds.add(kind);
				}
			}
		}
		for (const expected of [
			'paragraphs',
			'list',
			'steps',
			'table',
			'callout',
			'code',
			'links',
		]) {
			expect(kinds.has(expected as DocumentBlock['kind'])).toBe(true);
		}
	});

	it('links homepage decision cards to published articles', () => {
		const articles = getArticles();
		const slugs = new Set(articles.map((article) => article.slug));
		expect(decisions.length).toBeGreaterThan(0);
		for (const decision of decisions) {
			expect(slugs.has(decision.slug)).toBe(true);
			expect(decision.title.trim().length).toBeGreaterThan(0);
			expect(decision.description.trim().length).toBeGreaterThan(0);
			expect(decision.linkLabel.trim().length).toBeGreaterThan(0);
		}
	});

	it('looks up articles by slug', () => {
		const first = getArticles()[0];
		expect(first).toBeDefined();
		if (!first) {
			return;
		}
		expect(getArticleBySlug(first.slug)).toEqual(first);
		expect(getArticleBySlug('does-not-exist')).toBeUndefined();
	});
});
