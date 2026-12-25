import { randomUUID } from 'node:crypto';

import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import scalar from '@scalar/fastify-api-reference';
import type { FastifyBaseLogger } from 'fastify';
import Fastify from 'fastify';
import { NodeEnv } from '#/config/env.schema.ts';
import { env } from '#/config/env.ts';
import databasePlugin from '#/lib/db/database.plugin.ts';
import { createDatabaseService, type DatabaseService } from '#/lib/db/database.ts';
import registerErrorHandler from '#/lib/errors/error-handler.ts';
import loggerInstance from '#/lib/logger/logger.ts';
import authModule from '#/modules/auth/index.ts';
import employeeModule from '#/modules/employee/index.ts';
import healthModule from '#/modules/health/index.ts';

export default async function buildApp(options?: IOptions) {
	const app = Fastify({
		loggerInstance: options?.loggerInstance ?? loggerInstance,
		requestIdHeader: false,
		genReqId: () => randomUUID(),
	}).withTypeProvider<TypeBoxTypeProvider>();

	// enable cors, on required route only
	await app.register(fastifyCors, {
		origin: false,
	});

	// enable helmet, on required route only
	await app.register(fastifyHelmet, {
		global: false,
	});

	// enable swagger for documentations
	await app.register(fastifySwagger, {
		openapi: {
			info: {
				title: 'VCM',
				description: 'API documentation',
				version: '1.0.0',
			},
		},
	});

	if (env.NODE_ENV === NodeEnv.Development || env.NODE_ENV === NodeEnv.Stage) {
		await app.register(fastifySwaggerUi, {
			routePrefix: '/swagger',
		});

		await app.register(scalar, {
			routePrefix: '/docs',
		});
	}

	registerErrorHandler(app);

	await app.register(
		databasePlugin,
		options?.database
			? { database: options.database }
			: { createDatabase: () => createDatabaseService(env.DATABASE_URL) },
	);

	// Health probes are infrastructure endpoints, so they live at the root
	// rather than under a versioned API prefix.
	await app.register(healthModule);

	await app.register(authModule);

	await app.register(employeeModule);

	return app;
}

interface IOptions {
	loggerInstance?: FastifyBaseLogger;
	database?: DatabaseService;
}
