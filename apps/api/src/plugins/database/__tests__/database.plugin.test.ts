import Fastify from 'fastify';
import { describe, expect, it, vi } from 'vitest';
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

	it('logs a successful connection at startup', async () => {
		const app = Fastify();
		const database = createFakeDatabaseService({ status: ServiceStatus.UP });
		const infoSpy = vi.spyOn(app.log, 'info');

		await app.register(databasePlugin, { database });

		expect(database.checkHealthCalls).toBe(1);
		expect(infoSpy).toHaveBeenCalledWith('Database connected');
		await app.close();
	});

	it('logs a failed connection at startup without aborting', async () => {
		const app = Fastify();
		const database = createFakeDatabaseService({ status: ServiceStatus.DOWN });
		const errorSpy = vi.spyOn(app.log, 'error');

		await app.register(databasePlugin, { database });

		expect(database.checkHealthCalls).toBe(1);
		expect(errorSpy).toHaveBeenCalledWith(
			{ status: ServiceStatus.DOWN },
			'Database connection failed',
		);
		expect(app.database).toBe(database);
		await app.close();
	});

	it('logs a thrown health check failure without aborting', async () => {
		const app = Fastify();
		const database = createFakeDatabaseService({
			onCheckHealth: () => {
				throw new Error('connection refused');
			},
		});
		const errorSpy = vi.spyOn(app.log, 'error');

		await app.register(databasePlugin, { database });

		expect(errorSpy).toHaveBeenCalledWith(
			{ err: expect.any(Error) },
			'Database connection failed',
		);
		expect(app.database).toBe(database);
		await app.close();
	});

	it('throws when no database option is provided', async () => {
		const app = Fastify();

		await expect(app.register(databasePlugin, {})).rejects.toThrow(
			'Database plugin requires `database` or `createDatabase` option',
		);
		await app.close();
	});
});
