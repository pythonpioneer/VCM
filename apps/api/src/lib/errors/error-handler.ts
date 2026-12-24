import type { FastifyError, FastifyInstance } from 'fastify';

export default function registerErrorHandler(app: FastifyInstance): void {
	app.setErrorHandler((error: FastifyError, request, reply) => {
		const statusCode =
			error.statusCode !== undefined && error.statusCode >= 400 && error.statusCode < 500
				? error.statusCode
				: 500;
		const isServerError = statusCode >= 500;
		const label = isServerError ? 'Internal Server Error' : 'Request Error';
		const message = isServerError ? 'Internal Server Error' : error.message;

		request.log.error({ err: error, statusCode }, 'Request failed');

		reply.code(statusCode).send({
			statusCode,
			error: label,
			message,
		});
	});
}
