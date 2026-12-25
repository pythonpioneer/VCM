import { Value } from '@sinclair/typebox/value';
import fatal from '#/lib/errors/fatal.ts';
import { type Env, envSchema, NodeEnv } from './env.schema.ts';

function validateSeedConfiguration(config: Env): void {
	if (!config.SEED_DUMMY_EMPLOYEES) {
		return;
	}

	const details: string[] = [];
	if (config.NODE_ENV !== NodeEnv.Development) {
		details.push(
			'SEED_DUMMY_EMPLOYEES: dummy seeding is only allowed when NODE_ENV is development',
		);
	}
	if (config.SEED_EMPLOYEE_PASSWORD === undefined) {
		details.push('SEED_EMPLOYEE_PASSWORD: required when SEED_DUMMY_EMPLOYEES is enabled');
	}

	if (details.length > 0) {
		fatal('Invalid environment configuration', details);
	}
}

function loadEnv(): Env {
	const raw = { ...process.env };
	const withDefaults = Value.Default(envSchema, raw);
	const convertedValues = Value.Convert(envSchema, withDefaults);

	if (!Value.Check(envSchema, convertedValues)) {
		const details = [...Value.Errors(envSchema, convertedValues)].map(
			(e) => `${e.path || '/'}: ${e.message}`,
		);
		fatal('Invalid environment configuration', details);
	}

	validateSeedConfiguration(convertedValues);

	return Object.freeze(convertedValues);
}

export const env = loadEnv();
