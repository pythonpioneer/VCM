import { describe, expect, it } from 'vitest';
import { resolveApiProxyTarget } from '../api-proxy-target';

describe('resolveApiProxyTarget', () => {
	it('accepts an absolute HTTP(S) API origin and trims trailing slashes', () => {
		expect(resolveApiProxyTarget('http://localhost:8000')).toBe('http://localhost:8000');
		expect(resolveApiProxyTarget(' https://api.vcm.test/// ')).toBe('https://api.vcm.test');
	});

	it('fails fast when API_PROXY_TARGET is missing or invalid', () => {
		for (const missing of [undefined, '', '   ']) {
			expect(() => resolveApiProxyTarget(missing)).toThrow(
				'Missing required API_PROXY_TARGET in apps/web/.env for dev/preview.',
			);
		}
		for (const invalid of [
			'not-a-url',
			'ftp://api.vcm.test',
			// biome-ignore lint/security/noSecrets: invalid URL input used to verify credential rejection.
			'https://user:pass@api.vcm.test',
		]) {
			expect(() => resolveApiProxyTarget(invalid)).toThrow('Invalid API_PROXY_TARGET');
		}
	});
});
