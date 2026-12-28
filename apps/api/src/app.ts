import { randomUUID } from 'node:crypto';

import fastifyCookie from '@fastify/cookie';
import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import scalar from '@scalar/fastify-api-reference';
import type { FastifyBaseLogger } from 'fastify';
import Fastify from 'fastify';
import { NodeEnv } from '#/config/env/env.schema.ts';
import { env } from '#/config/env/env.ts';
import { createDatabaseService, type DatabaseService } from '#/lib/db/database.ts';
import registerErrorHandler from '#/lib/errors/error-handler.ts';
import loggerInstance from '#/lib/logger/logger.ts';
import { createRedisService, type RedisService } from '#/lib/redis/redis.ts';
import authModule from '#/modules/auth/index.ts';
import employeeModule from '#/modules/employee/index.ts';
import healthModule from '#/modules/health/index.ts';
import locationModule from '#/modules/location/index.ts';
import qrModule from '#/modules/qr/index.ts';
import vehicleModule from '#/modules/vehicle/index.ts';
import custodyModule from './modules/custody/index.ts';
import { authenticatePlugin } from './plugins/auth/authenticate.plugin.ts';
import databasePlugin from './plugins/database/database.plugin.ts';
import { authorizePlugin } from './plugins/rbac/authorize.plugin.ts';
import redisPlugin from './plugins/redis/redis.plugin.ts';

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

	// Parse cookies globally so auth routes and guards can read request.cookies.
	await app.register(fastifyCookie);

	// enable swagger for documentations
	await app.register(fastifySwagger, {
		openapi: {
			info: {
				title: 'VCM',
				description: 'API documentation',
				version: '1.0.0',
			},
		},
		// @fastify/swagger marks every declared body as required. A nullable body
		// schema means the body is optional (for example cookie-only auth calls),
		// so mirror that intent in the generated OpenAPI document.
		transformObject: (documentObject) => {
			if ('openapiObject' in documentObject && documentObject.openapiObject.paths) {
				for (const pathItem of Object.values(documentObject.openapiObject.paths)) {
					if (pathItem === undefined || !('post' in pathItem)) {
						continue;
					}
					const requestBody = pathItem.post?.requestBody;
					if (requestBody === undefined || !('content' in requestBody)) {
						continue;
					}
					const mediaType = requestBody.content['application/json'];
					if (
						mediaType?.schema !== undefined &&
						'nullable' in mediaType.schema &&
						mediaType.schema.nullable === true
					) {
						requestBody.required = false;
					}
				}
			}

			return 'openapiObject' in documentObject
				? documentObject.openapiObject
				: documentObject.swaggerObject;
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
	await app.register(
		redisPlugin,
		options?.redis
			? { redis: options.redis }
			: {
					createRedis: () =>
						createRedisService(env.REDIS_URL, {
							connectTimeoutMs: env.REDIS_CONNECT_TIMEOUT_MS,
							pingTimeoutMs: env.REDIS_PING_TIMEOUT_MS,
							unavailableCooldownMs: env.REDIS_UNAVAILABLE_COOLDOWN_MS,
							onError: (error) => app.log.error({ err: error }, 'Redis client error'),
						}),
				},
	);
	await app.register(authenticatePlugin);
	await app.register(authorizePlugin);

	// Health probes are infrastructure endpoints, so they live at the root
	// rather than under a versioned API prefix.
	await app.register(healthModule);
	await app.register(authModule, { prefix: '/auth' });
	await app.register(employeeModule, { prefix: '/employees' });
	await app.register(locationModule, { prefix: '/locations' });
	await app.register(vehicleModule, { prefix: '/vehicles' });
	await app.register(qrModule, { prefix: '/qr' });
	await app.register(custodyModule, { prefix: '/custody' });

	return app;
}

interface IOptions {
	loggerInstance?: FastifyBaseLogger;
	database?: DatabaseService;
	redis?: RedisService;
}
