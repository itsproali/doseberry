import Constants from 'expo-constants';

/** Port of ../platform-server's `pnpm dev` (PORT in its .env). */
const API_PORT = 8080;

/**
 * Base URL of the Doseberry API: the doseberry app on the platform server (/v1/doseberry).
 * 1. EXPO_PUBLIC_API_URL wins when set (staging/production builds).
 * 2. In development, reuse the host that serves the JS bundle, so the same code works on
 *    the iOS Simulator, the Android emulator and a physical device on the same Wi-Fi.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return `http://${host ?? 'localhost'}:${API_PORT}/v1/doseberry`;
}

/**
 * Public website (EXPO_PUBLIC_WEB_URL, e.g. https://doseberry.mdali.dev). When set, shared
 * invite links point there (an https link opens the app through Android App Links, and chat
 * apps make it tappable); otherwise they use the doseberry:// scheme.
 */
const webUrl = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/$/, '') || undefined;

/** Where the help, privacy and terms pages live, with or without EXPO_PUBLIC_WEB_URL. */
const SITE_URL = 'https://doseberry.mdali.dev';

export const config = {
  apiUrl: resolveApiUrl(),
  webUrl,
  siteUrl: webUrl ?? SITE_URL,
  /**
   * Google sign-in (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID, EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID): the web
   * client id is the audience of the ID token the API checks. Google is hidden while unset.
   */
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || undefined,
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || undefined,
} as const;
