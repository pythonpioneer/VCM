import { stat } from 'node:fs/promises';
import path from 'node:path';

export const LOCAL_ANDROID_APK_PATH = '/downloads/vcm-mobile.apk';
const LOCAL_ANDROID_APK_FILE = 'downloads/vcm-mobile.apk';

export interface MobileDownload {
	href: string;
	source: 'remote' | 'local';
	sizeBytes?: number;
}

export interface MobileDownloadOptions {
	remoteUrl?: string;
	publicDir?: string;
}

/**
 * Accepts only absolute HTTPS download URLs so the public download page can
 * never be pointed at credential-bearing or non-HTTP locations by config.
 */
export function resolveRemoteDownloadUrl(raw: string | undefined): string | undefined {
	const trimmed = raw?.trim();
	if (!trimmed) {
		return undefined;
	}

	let url: URL;
	try {
		url = new URL(trimmed);
	} catch {
		return undefined;
	}

	if (url.protocol !== 'https:') {
		return undefined;
	}

	if (url.username.length > 0 || url.password.length > 0) {
		return undefined;
	}

	return url.toString();
}

export async function getMobileDownload(
	options: MobileDownloadOptions = {},
): Promise<MobileDownload | undefined> {
	const configuredUrl = options.remoteUrl ?? process.env.MOBILE_APP_DOWNLOAD_URL;
	if (configuredUrl?.trim()) {
		const remoteUrl = resolveRemoteDownloadUrl(configuredUrl);
		if (remoteUrl) {
			return { href: remoteUrl, source: 'remote' };
		}
		console.warn('Ignoring invalid MOBILE_APP_DOWNLOAD_URL; expecting an absolute HTTPS URL');
	}

	const publicDir = options.publicDir ?? path.join(process.cwd(), 'public');
	const filePath = path.join(publicDir, LOCAL_ANDROID_APK_FILE);

	try {
		const fileInfo = await stat(filePath);
		if (!fileInfo.isFile() || fileInfo.size === 0) {
			return undefined;
		}
		return { href: LOCAL_ANDROID_APK_PATH, source: 'local', sizeBytes: fileInfo.size };
	} catch {
		return undefined;
	}
}

export function formatFileSize(bytes: number): string {
	if (bytes < 1024) {
		return `${bytes} B`;
	}
	if (bytes < 1024 * 1024) {
		return `${(bytes / 1024).toFixed(1)} KB`;
	}
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
