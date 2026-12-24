import type buildApp from '#/app.ts';

import { flushBootstrapLogs } from '#/lib/logger/bootstrap.ts';

type AppInstance = Awaited<ReturnType<typeof buildApp>>;

interface FlushableLogger {
	flush(callback: (error?: Error) => void): void;
}

function isFlushableLogger(logger: unknown): logger is FlushableLogger {
	return (
		typeof logger === 'object' &&
		logger !== null &&
		'flush' in logger &&
		typeof logger.flush === 'function'
	);
}

export function flushLogger(logger: unknown): Promise<void> {
	if (!isFlushableLogger(logger)) {
		return Promise.reject(new Error('Logger does not support flushing'));
	}

	return new Promise((resolve, reject) => {
		logger.flush((error) => {
			if (error) {
				reject(error);
				return;
			}

			resolve();
		});
	});
}

export async function flushAppLogs(app: AppInstance): Promise<void> {
	try {
		await flushLogger(app.log);
	} finally {
		flushBootstrapLogs();
	}
}
