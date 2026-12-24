import type { FastifyInstance } from 'fastify';
import type { DatabaseService } from './database.ts';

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
}

// Expose decorator to sibling routes when registered with app.register().
export default Object.assign(databasePlugin, {
	[Symbol.for('skip-override')]: true,
});
