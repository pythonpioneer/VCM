import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { getArticles } from '@/content/articles';
import { formatFileSize, getMobileDownload, resolveRemoteDownloadUrl } from '@/lib/downloads';

describe('articles', () => {
	it('exposes unique, non-empty slugs sorted newest first', () => {
		const articles = getArticles();
		expect(articles.length).toBeGreaterThanOrEqual(2);

		const slugs = articles.map((article) => article.slug);
		expect(new Set(slugs).size).toBe(slugs.length);

		for (const article of articles) {
			expect(article.slug.length).toBeGreaterThan(0);
			expect(article.sections.length).toBeGreaterThan(0);
		}

		const dates = articles.map((article) => article.publishedAt);
		expect(dates).toEqual([...dates].sort((left, right) => right.localeCompare(left)));
	});
});

describe('resolveRemoteDownloadUrl', () => {
	it('accepts absolute HTTPS URLs', () => {
		expect(resolveRemoteDownloadUrl('https://downloads.vcm.example/app.apk')).toBe(
			'https://downloads.vcm.example/app.apk',
		);
		expect(resolveRemoteDownloadUrl('  https://downloads.vcm.example/app.apk  ')).toBe(
			'https://downloads.vcm.example/app.apk',
		);
	});

	it('rejects missing, non-HTTPS, malformed, and credential-bearing URLs', () => {
		for (const value of [
			undefined,
			'',
			'   ',
			'not-a-url',
			'http://downloads.vcm.example/app.apk',
			'ftp://downloads.vcm.example/app.apk',
			// biome-ignore lint/security/noSecrets: invalid URL input used to verify credential rejection.
			'https://user:pass@downloads.vcm.example/app.apk',
		]) {
			expect(resolveRemoteDownloadUrl(value)).toBeUndefined();
		}
	});
});

describe('formatFileSize', () => {
	it('formats bytes, kilobytes, and megabytes', () => {
		expect(formatFileSize(512)).toBe('512 B');
		expect(formatFileSize(2048)).toBe('2.0 KB');
		expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
	});
});

describe('getMobileDownload', () => {
	it('prefers a configured remote URL', async () => {
		await expect(
			getMobileDownload({
				remoteUrl: 'https://downloads.vcm.example/app.apk',
				publicDir: '/nonexistent',
			}),
		).resolves.toEqual({
			href: 'https://downloads.vcm.example/app.apk',
			source: 'remote',
		});
	});

	it('finds and measures a local APK file', async () => {
		const publicDir = await mkdtemp(path.join(tmpdir(), 'vcm-site-'));
		try {
			await mkdir(path.join(publicDir, 'downloads'), { recursive: true });
			await writeFile(
				path.join(publicDir, 'downloads', 'vcm-mobile.apk'),
				Buffer.alloc(2048),
			);

			await expect(getMobileDownload({ remoteUrl: '', publicDir })).resolves.toEqual({
				href: '/downloads/vcm-mobile.apk',
				source: 'local',
				sizeBytes: 2048,
			});
		} finally {
			await rm(publicDir, { recursive: true, force: true });
		}
	});

	it('returns undefined when no local APK exists', async () => {
		const publicDir = await mkdtemp(path.join(tmpdir(), 'vcm-site-'));
		try {
			await expect(getMobileDownload({ remoteUrl: '', publicDir })).resolves.toBeUndefined();
		} finally {
			await rm(publicDir, { recursive: true, force: true });
		}
	});
});
