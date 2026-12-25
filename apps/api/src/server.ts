import buildApp from '#/app.ts';
import { env } from '#/config/env/env.ts';
import { seedDummyData } from '#/lib/db/seeds/dummy-data.seed.ts';
import fatal from '#/lib/errors/fatal.ts';
import registerSignalHandler from '#/lib/lifecycle/signals.ts';
import { flushAppLogs } from '#/lib/logger/flush.ts';

type AppInstance = Awaited<ReturnType<typeof buildApp>>;

async function seedDummyDataIfEnabled(app: AppInstance): Promise<void> {
	if (!env.SEED_DUMMY_EMPLOYEES) {
		return;
	}

	const password = env.SEED_EMPLOYEE_PASSWORD;
	if (password === undefined) {
		// Env validation should make this unreachable, but never start with an
		// implicit/empty credential if configuration loading changes.
		app.log.error('SEED_EMPLOYEE_PASSWORD is missing; skipping dummy data seeding');
		return;
	}

	try {
		const result = await seedDummyData(app.database.client, { password });
		app.log.info(result, 'Dummy data seeded');
	} catch (error) {
		// Seeding is a development convenience; keep the API available so /health
		// can report database trouble instead of crashing at boot.
		app.log.error({ err: error }, 'Dummy data seeding failed; continuing startup');
	}
}

async function startServer() {
	const app = await buildApp();

	await seedDummyDataIfEnabled(app);
	registerSignalHandler(app);

	try {
		await app.listen({ port: env.PORT, host: env.HOST });
		app.log.info({ port: env.PORT, host: env.HOST }, 'Server Started Successfully!');
	} catch (error) {
		app.log.fatal({ err: error }, 'Failed to Start Server');
		await app.close();
		await flushAppLogs(app);
		process.exit(1);
	}
}

startServer().catch((err) => {
	fatal('Fatal Startup Error', err instanceof Error ? [err.stack ?? err.message] : [String(err)]);
});
