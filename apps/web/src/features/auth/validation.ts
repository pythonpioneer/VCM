import type { LoginFieldErrors, LoginInput } from './types.ts';

export const LOGIN_LIMITS = {
	identifierMaxLength: 254,
	passwordMinLength: 8,
	passwordMaxLength: 128,
} as const;

/**
 * Mirrors the API login schema so obvious mistakes are caught before a network
 * request; the server remains the source of truth for authentication.
 */
export function validateLoginInput(input: LoginInput): LoginFieldErrors {
	const errors: LoginFieldErrors = {};
	const identifier = input.identifier.trim();

	if (identifier.length === 0) {
		errors.identifier = 'Enter your email, employee code, or phone number.';
	} else if (identifier.length > LOGIN_LIMITS.identifierMaxLength) {
		errors.identifier = `Identifier must be at most ${LOGIN_LIMITS.identifierMaxLength} characters.`;
	}

	if (input.password.length === 0) {
		errors.password = 'Enter your password.';
	} else if (
		input.password.length < LOGIN_LIMITS.passwordMinLength ||
		input.password.length > LOGIN_LIMITS.passwordMaxLength
	) {
		errors.password = `Password must be between ${LOGIN_LIMITS.passwordMinLength} and ${LOGIN_LIMITS.passwordMaxLength} characters.`;
	}

	return errors;
}

export function hasFieldErrors(errors: LoginFieldErrors): boolean {
	return errors.identifier !== undefined || errors.password !== undefined;
}
