import Constants from 'expo-constants';

const API_PORT = 4000;

/**
 * Base URL of the Doseberry API.
 * 1. EXPO_PUBLIC_API_URL wins when set (staging/production builds).
 * 2. In development, reuse the host that serves the JS bundle, so the same code works on
 *    the iOS Simulator, the Android emulator and a physical device on the same Wi-Fi.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:${API_PORT}/v1`;
}

export const config = {
  apiUrl: resolveApiUrl(),
} as const;
