import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '#/lib/auth/password.ts';

const PHC_ARGON2ID_PATTERN = /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/;
const LAST_PHC_SEGMENT_PATTERN = /\$[^$]+$/;

describe('password hashing', () => {
	it('hashes passwords with Argon2id in PHC format without storing the plaintext', async () => {
		const password = 'correct horse battery staple';
		const hash = await hashPassword(password);

		expect(hash).toMatch(PHC_ARGON2ID_PATTERN);
		expect(hash).not.toContain(password);
		await expect(verifyPassword(password, hash)).resolves.toBe(true);
	});

	it('uses a fresh salt for every hash of the same password', async () => {
		const password = 'same-password-value';
		const [firstHash, secondHash] = await Promise.all([
			hashPassword(password),
			hashPassword(password),
		]);

		expect(firstHash).not.toBe(secondHash);
		await expect(verifyPassword(password, firstHash)).resolves.toBe(true);
		await expect(verifyPassword(password, secondHash)).resolves.toBe(true);
	});

	it('rejects an incorrect password', async () => {
		const hash = await hashPassword('correct-password');

		await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
	});

	it('round-trips non-ASCII passwords', async () => {
		const password = 'pässwörd-🔐-密码';
		const hash = await hashPassword(password);

		await expect(verifyPassword(password, hash)).resolves.toBe(true);
		await expect(verifyPassword('passwörd-🔐-密码', hash)).resolves.toBe(false);
	});

	it('fails closed for malformed or unsupported hashes', async () => {
		const hash = await hashPassword('valid-password');
		const malformedHashes = [
			'',
			'plain-text-password',
			hash.replace('$argon2id$', '$argon2i$'),
			hash.replace('$v=19$', '$v=16$'),
			hash.replace('m=19456', 'm=999999999'),
			`${hash}$extra`,
			hash.replace(LAST_PHC_SEGMENT_PATTERN, '$AAAA'),
		];

		await Promise.all(
			malformedHashes.map(async (malformed) => {
				await expect(verifyPassword('valid-password', malformed), malformed).resolves.toBe(
					false,
				);
			}),
		);
	});

	it('refuses to hash an empty password', async () => {
		await expect(hashPassword('')).rejects.toThrow('Password must not be empty');
	});
});
