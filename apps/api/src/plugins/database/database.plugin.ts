import type { FastifyInstance } from 'fastify';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import type { DatabaseService } from '#/lib/db/database.ts';

declare module 'fastify' {
	interface FastifyInstance {
		database: DatabaseService;
	}
}

export interface DatabasePluginOptions {
	database?: DatabaseService;
	createDatabase?: () => DatabaseService | Promise<DatabaseService>;
}

async function databasePlugin(app: FastifyInstance, options: DatabasePluginOptions): Promise<void> {
	const database = options.database ?? (await options.createDatabase?.());
	if (!database) {
		throw new Error('Database plugin requires `database` or `createDatabase` option');
	}

	app.decorate('database', database);
	app.addHook('onClose', async () => {
		await database.close();
	});

	// Ping once during boot so operators get an explicit connectivity signal.
	// Failures are logged without aborting startup so readiness probes can report
	// the database as unavailable while the process stays observable.
	try {
		const health = await database.checkHealth();
		if (health.status === ServiceStatus.UP) {
			app.log.info('Database connected');
		} else {
			app.log.error({ status: health.status }, 'Database connection failed');
		}
	} catch (error) {
		app.log.error({ err: error }, 'Database connection failed');
	}
}

// Expose decorator to sibling routes when registered with app.register().
export default Object.assign(databasePlugin, {
	[Symbol.for('skip-override')]: true,
});
