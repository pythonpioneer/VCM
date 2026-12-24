import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { ServiceStatus } from '#/constants/healthStatus.ts';
import { createFakeDatabaseService } from '../../../__tests__/helpers/database.ts';
import databasePlugin from '../database.plugin.ts';

describe('databasePlugin', () => {
	it('decorates fastify with the provided database service', async () => {
		const app = Fastify();
		const database = createFakeDatabaseService({ status: ServiceStatus.UP });

		await app.register(databasePlugin, { database });

		expect(app.database).toBe(database);
		await app.close();
	});

	it('uses createDatabase factory when database is not provided', async () => {
		const app = Fastify();
		const database = createFakeDatabaseService({ status: ServiceStatus.UP });

		await app.register(databasePlugin, { createDatabase: () => database });

		expect(app.database).toBe(database);
		await app.close();
	});

	it('closes database service on app close', async () => {
		const app = Fastify();
		const database = createFakeDatabaseService({ status: ServiceStatus.UP });

		await app.register(databasePlugin, { database });
		await app.close();

		expect(database.closeCalls).toBe(1);
	});

	it('throws when no database option is provided', async () => {
		const app = Fastify();

		await expect(app.register(databasePlugin, {})).rejects.toThrow(
			'Database plugin requires `database` or `createDatabase` option',
		);
		await app.close();
	});
});
