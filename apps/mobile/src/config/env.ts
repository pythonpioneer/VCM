import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { resolveApiBaseUrl } from './resolve-api-url';

export const env = {
	apiBaseUrl: resolveApiBaseUrl(
		process.env.EXPO_PUBLIC_API_URL,
		Constants.expoConfig?.hostUri,
		Platform.OS,
		process.env.EXPO_PUBLIC_API_PORT,
	),
};
