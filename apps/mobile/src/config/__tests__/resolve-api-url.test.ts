import { describe, expect, it } from 'vitest';
import { resolveApiBaseUrl } from '../resolve-api-url';

describe('resolveApiBaseUrl', () => {
	it('prefers an explicit API URL and trims trailing slashes', () => {
		expect(resolveApiBaseUrl(' https://api.vcm.test/// ', '192.168.1.10:3002', 'ios')).toBe(
			'https://api.vcm.test',
		);
	});

	it('derives the API URL from the Expo dev host for simulators and devices', () => {
		expect(resolveApiBaseUrl(undefined, '192.168.1.42:3002', 'ios')).toBe(
			'http://192.168.1.42:8000',
		);
		expect(resolveApiBaseUrl('  ', '192.168.1.42:3002', 'android')).toBe(
			'http://192.168.1.42:8000',
		);
		expect(resolveApiBaseUrl(undefined, 'exp://192.168.1.42:3002', 'ios')).toBe(
			'http://192.168.1.42:8000',
		);
	});

	it('maps loopback dev hosts to the Android emulator host alias', () => {
		expect(resolveApiBaseUrl(undefined, 'localhost:3002', 'android')).toBe(
			'http://10.0.2.2:8000',
		);
		expect(resolveApiBaseUrl(undefined, '127.0.0.1:3002', 'android')).toBe(
			'http://10.0.2.2:8000',
		);
		expect(resolveApiBaseUrl(undefined, '[::1]:3002', 'android')).toBe('http://10.0.2.2:8000');
		expect(resolveApiBaseUrl(undefined, 'localhost:3002', 'ios')).toBe('http://localhost:8000');
	});

	it('falls back to localhost when no dev host is available', () => {
		expect(resolveApiBaseUrl(undefined, undefined, 'ios')).toBe('http://localhost:8000');
		expect(resolveApiBaseUrl(undefined, 'not a host', 'ios')).toBe('http://localhost:8000');
	});

	it('rejects invalid explicit API URLs', () => {
		expect(() => resolveApiBaseUrl('ftp://api.vcm.test', undefined, 'ios')).toThrow(
			'only http and https URLs are supported',
		);
		expect(() => resolveApiBaseUrl('not a url', undefined, 'ios')).toThrow(
			'expected an http(s) URL',
		);
	});
});
