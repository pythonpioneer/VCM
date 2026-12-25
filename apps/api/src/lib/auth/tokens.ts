import { createHash, randomBytes } from 'node:crypto';

const REFRESH_TOKEN_BYTES = 48;

export function generateRefreshToken(): string {
	return randomBytes(REFRESH_TOKEN_BYTES).toString('base64url');
}

// Only the hash is persisted so a leaked database row cannot be replayed.
export function hashRefreshToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}
