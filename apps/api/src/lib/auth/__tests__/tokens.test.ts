import { describe, expect, it } from 'vitest';
import { generateRefreshToken, hashRefreshToken } from '../tokens.ts';

describe('refresh tokens', () => {
	it('generates unique opaque tokens and hashes them deterministically', () => {
		const first = generateRefreshToken();
		const second = generateRefreshToken();

		expect(first).not.toBe(second);
		expect(first.length).toBeGreaterThanOrEqual(32);
		expect(hashRefreshToken(first)).toBe(hashRefreshToken(first));
		expect(hashRefreshToken(first)).not.toBe(first);
		expect(hashRefreshToken(first)).toHaveLength(64);
	});
});
