import { Value } from '@sinclair/typebox/value';
import fatal from '#/lib/errors/fatal.ts';
import { type Env, envSchema } from './env.schema.ts';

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

	return Object.freeze(convertedValues);
}

export const env = loadEnv();
