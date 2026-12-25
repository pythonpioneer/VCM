import { argon2, randomBytes, timingSafeEqual } from 'node:crypto';

// Argon2id costs follow the OWASP minimum recommendation (19 MiB, t=2, p=1)
// and are stored alongside each hash so they can be raised without breaking
// existing credentials.
const ARGON2_ALGORITHM = 'argon2id';
const HASH_VERSION = 19;
const COST = {
	memoryKib: 19_456,
	passes: 2,
	parallelism: 1,
} as const;
const SALT_BYTES = 16;
const TAG_BYTES = 32;

// Upper bounds guard verification against pathological stored parameters
// (e.g. a corrupted row requesting unbounded memory).
const MIN_MEMORY_KIB = 1_024;
const MAX_MEMORY_KIB = 1_048_576;
const MAX_PASSES = 20;
const MAX_PARALLELISM = 16;
const MIN_SALT_BYTES = 8;
const MAX_SALT_BYTES = 64;
const MIN_TAG_BYTES = 16;
const MAX_TAG_BYTES = 128;

// PHC-style string: $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
const PHC_HASH_PATTERN =
	/^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9_-]+)\$([A-Za-z0-9_-]+)$/;

interface DerivationCost {
	memory: number;
	passes: number;
	parallelism: number;
	tagLength: number;
}

function deriveKey(password: string, salt: Buffer, cost: DerivationCost): Promise<Buffer> {
	return new Promise((resolve, reject) => {
		argon2(
			ARGON2_ALGORITHM,
			{
				message: Buffer.from(password, 'utf8'),
				nonce: salt,
				parallelism: cost.parallelism,
				tagLength: cost.tagLength,
				memory: cost.memory,
				passes: cost.passes,
			},
			(error, derivedKey) => {
				if (error) {
					reject(error);
					return;
				}
				resolve(derivedKey);
			},
		);
	});
}

export async function hashPassword(password: string): Promise<string> {
	if (password.length === 0) {
		throw new Error('Password must not be empty');
	}

	const salt = randomBytes(SALT_BYTES);
	const derivedKey = await deriveKey(password, salt, {
		memory: COST.memoryKib,
		passes: COST.passes,
		parallelism: COST.parallelism,
		tagLength: TAG_BYTES,
	});

	return `$argon2id$v=${HASH_VERSION}$m=${COST.memoryKib},t=${COST.passes},p=${COST.parallelism}$${salt.toString('base64url')}$${derivedKey.toString('base64url')}`;
}

/**
 * Verifies a password against a stored PHC hash. Malformed or unsupported
 * hashes fail closed without attempting key derivation.
 */
export async function verifyPassword(password: string, encodedHash: string): Promise<boolean> {
	const match = PHC_HASH_PATTERN.exec(encodedHash);
	if (!match) {
		return false;
	}

	const memory = Number.parseInt(match[1], 10);
	const passes = Number.parseInt(match[2], 10);
	const parallelism = Number.parseInt(match[3], 10);
	const salt = Buffer.from(match[4], 'base64url');
	const expected = Buffer.from(match[5], 'base64url');

	const parametersInRange =
		memory >= MIN_MEMORY_KIB &&
		memory <= MAX_MEMORY_KIB &&
		passes >= 1 &&
		passes <= MAX_PASSES &&
		parallelism >= 1 &&
		parallelism <= MAX_PARALLELISM;
	const lengthsInRange =
		salt.length >= MIN_SALT_BYTES &&
		salt.length <= MAX_SALT_BYTES &&
		expected.length >= MIN_TAG_BYTES &&
		expected.length <= MAX_TAG_BYTES;

	if (!parametersInRange || !lengthsInRange) {
		return false;
	}

	const actual = await deriveKey(password, salt, {
		memory,
		passes,
		parallelism,
		tagLength: expected.length,
	});

	return actual.length === expected.length && timingSafeEqual(actual, expected);
}
