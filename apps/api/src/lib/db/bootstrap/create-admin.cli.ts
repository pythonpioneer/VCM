import { Command, Option } from 'commander';
import { CreateAdminError, type CreateAdminInput } from './create-admin.ts';

export type AdminCliInput = Omit<CreateAdminInput, 'password'>;

interface RawCreateAdminOptions {
	code?: string;
	name?: string;
	email?: string;
	phone?: string;
	locationCode?: string;
	locationName?: string;
	locationType?: string;
	dryRun?: boolean;
	// Only registered so an attempt to pass a secret gets explicit guidance
	// instead of a generic unknown-option error from Commander.
	password?: string | boolean;
}

function parseEnvBoolean(name: string, value: string | undefined): boolean {
	if (value === undefined || value.trim().length === 0) {
		return false;
	}
	const normalized = value.trim().toLowerCase();
	if (normalized === 'true' || normalized === '1') {
		return true;
	}
	if (normalized === 'false' || normalized === '0') {
		return false;
	}
	throw new CreateAdminError(`Invalid ${name} value`, [`${name} must be true or false`]);
}

export function resolveAdminCliInput(
	options: RawCreateAdminOptions,
	env: NodeJS.ProcessEnv = process.env,
): AdminCliInput {
	if (options.password !== undefined) {
		throw new CreateAdminError('Passwords are not accepted as command-line options', [
			'Type the password at the hidden prompt, or pipe it on stdin for non-interactive runs',
		]);
	}

	const dryRun =
		options.dryRun === true ? true : parseEnvBoolean('ADMIN_DRY_RUN', env.ADMIN_DRY_RUN);

	return {
		employeeCode: options.code ?? env.ADMIN_EMPLOYEE_CODE,
		name: options.name ?? env.ADMIN_NAME,
		email: options.email ?? env.ADMIN_EMAIL,
		phone: options.phone ?? env.ADMIN_PHONE,
		locationCode: options.locationCode ?? env.ADMIN_LOCATION_CODE,
		locationName: options.locationName ?? env.ADMIN_LOCATION_NAME,
		locationType: options.locationType ?? env.ADMIN_LOCATION_TYPE,
		dryRun,
	};
}

// Build one command definition used by both the CLI entry point and tests. The
// handler receives resolved input so Commander owns parsing and help output.
export function createAdminCommand(
	handler: (input: AdminCliInput) => Promise<void> | void,
	env: NodeJS.ProcessEnv = process.env,
): Command {
	return new Command()
		.name('create-admin')
		.description(
			'Creates the first ADMIN in the configured database. The admin password is requested ' +
				'without echo when stdin is a terminal, or read from piped stdin for non-interactive ' +
				'runs. Passwords are never accepted as command-line options.',
		)
		.option('--code <code>', 'employee code (default: ADM-001, env: ADMIN_EMPLOYEE_CODE)')
		.option('--name <name>', 'admin display name (env: ADMIN_NAME)')
		.option('--email <email>', 'admin email (env: ADMIN_EMAIL)')
		.option('--phone <phone>', 'optional phone (env: ADMIN_PHONE)')
		.option('--location-code <code>', 'location code (env: ADMIN_LOCATION_CODE)')
		.option(
			'--location-name <name>',
			'used when creating the location (env: ADMIN_LOCATION_NAME)',
		)
		.option(
			'--location-type <type>',
			'used when creating the location (env: ADMIN_LOCATION_TYPE)',
		)
		.option('--dry-run', 'validate and print the result without writing rows')
		.addOption(new Option('--password [value]', 'not supported').hideHelp())
		.allowExcessArguments(false)
		.addHelpText(
			'after',
			'\nEnvironment:\n' +
				'  DATABASE_URL              required PostgreSQL connection string\n' +
				'  REDIS_URL                 optional; invalidates employee cache after creation\n' +
				'\nFlags take precedence over ADMIN_* environment variables.\n',
		)
		.action(async (options: RawCreateAdminOptions) => {
			await handler(resolveAdminCliInput(options, env));
		});
}
