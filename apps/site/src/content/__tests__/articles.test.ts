import { describe, expect, it } from 'vitest';

import { getArticleBySlug, getArticles } from '@/content/articles';

const KEBAB_CASE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

	it('fills every article with complete, non-empty content', () => {
		for (const article of getArticles()) {
			expect(article.title.trim().length).toBeGreaterThan(0);
			expect(article.summary.trim().length).toBeGreaterThan(0);
			expect(article.section.trim().length).toBeGreaterThan(0);
			expect(article.readingMinutes).toBeGreaterThan(0);
			expect(Number.isNaN(Date.parse(article.publishedAt))).toBe(false);
			expect(article.takeaways.length).toBeGreaterThanOrEqual(2);
			expect(article.sections.length).toBeGreaterThanOrEqual(3);

			for (const takeaway of article.takeaways) {
				expect(takeaway.trim().length).toBeGreaterThan(0);
			}
			for (const section of article.sections) {
				expect(section.heading.trim().length).toBeGreaterThan(0);
				expect(section.paragraphs.length).toBeGreaterThan(0);
				for (const paragraph of section.paragraphs) {
					expect(paragraph.trim().length).toBeGreaterThan(0);
				}
			}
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
