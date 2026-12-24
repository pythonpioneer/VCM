import buildApp from '#/app.ts';
import { env } from '#/config/env.ts';
import fatal from '#/lib/errors/fatal.ts';
import registerSignalHandler from '#/lib/lifecycle/signals.ts';
import { flushAppLogs } from '#/lib/logger/flush.ts';

async function startServer() {
	const app = await buildApp();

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
