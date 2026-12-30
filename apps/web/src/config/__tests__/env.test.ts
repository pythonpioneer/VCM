import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from '../env';

describe('resolveApiBaseUrl', () => {
	it('uses the same-origin /api proxy when VITE_API_URL is empty', () => {
		expect(resolveApiBaseUrl(undefined)).toBe('/api');
		expect(resolveApiBaseUrl('')).toBe('/api');
		expect(resolveApiBaseUrl('   ')).toBe('/api');
	});

	it('trims trailing slashes from relative and absolute API URLs', () => {
		expect(resolveApiBaseUrl('/gateway/api///')).toBe('/gateway/api');
		expect(resolveApiBaseUrl(' https://api.vcm.test/// ')).toBe('https://api.vcm.test');
	});

	it('rejects malformed and non-HTTP absolute URLs', () => {
		expect(() => resolveApiBaseUrl('ftp://api.vcm.test')).toThrow(
			'only http and https URLs are supported',
		);
		expect(() => resolveApiBaseUrl('not a url')).toThrow(
			'expected an http(s) URL or an absolute path',
		);
	});
});
