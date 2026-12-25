import type { FastifyInstance } from 'fastify';

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Keep credentials out of logs while still recording the submitted fields.
function getLoggableLoginInput(body: unknown): Record<string, unknown> {
	if (!isRecord(body)) {
		return { bodyType: typeof body };
	}

	const { password, ...input } = body;
	return {
		...input,
		passwordProvided: typeof password === 'string' && password.length > 0,
	};
}

export default function authRoutes(app: FastifyInstance) {
	app.post('/login', async (request) => {
		request.log.info(
			{ loginInput: getLoggableLoginInput(request.body) },
			'Login input received',
		);
		return { received: true };
	});
}
