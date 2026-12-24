import bootstrapLogger, { flushBootstrapLogs } from '#/lib/logger/bootstrap.ts';

/**
 * Terminates the application process immediately with an error state.
 * Logs a structured fatal record through the bootstrap logger (which works
 * before Fastify exists) and flushes stderr before exiting.
 *
 * @param message - A high-level description of the error.
 * @param details - An optional array of strings providing extra context or steps to fix the error.
 * @returns This function never returns as it terminates the Node.js process.
 */
export default function fatal(message: string, details?: string[]): never {
	bootstrapLogger.fatal({ details }, message);
	flushBootstrapLogs();
	process.exit(1);
}
