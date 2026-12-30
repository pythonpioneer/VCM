import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from '../resolve-api-url';

describe('resolveApiBaseUrl', () => {
	it('prefers an explicit API URL and trims trailing slashes', () => {
		expect(
			resolveApiBaseUrl(' https://api.vcm.test/// ', '192.168.1.10:3002', 'ios', undefined),
		).toBe('https://api.vcm.test');
	});

	it('derives the API URL from the Expo dev host and configured port', () => {
		expect(resolveApiBaseUrl(undefined, '192.168.1.42:3002', 'ios', '8000')).toBe(
			'http://192.168.1.42:8000',
		);
		expect(resolveApiBaseUrl('  ', '192.168.1.42:3002', 'android', '8080')).toBe(
			'http://192.168.1.42:8080',
		);
		expect(resolveApiBaseUrl(undefined, 'exp://192.168.1.42:3002', 'ios', '8000')).toBe(
			'http://192.168.1.42:8000',
		);
	});

	it('maps loopback dev hosts to the Android emulator host alias', () => {
		expect(resolveApiBaseUrl(undefined, 'localhost:3002', 'android', '8000')).toBe(
			'http://10.0.2.2:8000',
		);
		expect(resolveApiBaseUrl(undefined, '127.0.0.1:3002', 'android', '8000')).toBe(
			'http://10.0.2.2:8000',
		);
		expect(resolveApiBaseUrl(undefined, '[::1]:3002', 'android', '8000')).toBe(
			'http://10.0.2.2:8000',
		);
		expect(resolveApiBaseUrl(undefined, 'localhost:3002', 'ios', '8000')).toBe(
			'http://localhost:8000',
		);
	});

	it('requires an explicit API URL when no Expo dev host is available', () => {
		expect(() => resolveApiBaseUrl(undefined, undefined, 'ios', '8000')).toThrow(
			'Missing EXPO_PUBLIC_API_URL',
		);
		expect(() => resolveApiBaseUrl('   ', 'not a host', 'ios', '8000')).toThrow(
			'Missing EXPO_PUBLIC_API_URL',
		);
	});

	it('requires a valid EXPO_PUBLIC_API_PORT when deriving the API URL', () => {
		expect(() => resolveApiBaseUrl(undefined, '192.168.1.42:3002', 'ios', undefined)).toThrow(
			'Missing EXPO_PUBLIC_API_PORT',
		);
		for (const missing of ['', '   ']) {
			expect(() => resolveApiBaseUrl(undefined, '192.168.1.42:3002', 'ios', missing)).toThrow(
				'Missing EXPO_PUBLIC_API_PORT',
			);
		}
		for (const invalid of ['abc', '0', '65536', '80.5']) {
			expect(() => resolveApiBaseUrl(undefined, '192.168.1.42:3002', 'ios', invalid)).toThrow(
				'Invalid EXPO_PUBLIC_API_PORT',
			);
		}
	});

	it('rejects invalid explicit API URLs', () => {
		expect(() => resolveApiBaseUrl('ftp://api.vcm.test', undefined, 'ios', undefined)).toThrow(
			'only http and https URLs are supported',
		);
		expect(() => resolveApiBaseUrl('not a url', undefined, 'ios', undefined)).toThrow(
			'expected an http(s) URL',
		);
	});
});
