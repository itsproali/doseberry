import type { AuthUser } from '@doseberry/shared';
import * as SecureStore from 'expo-secure-store';

// Keychain (iOS) / Keystore-backed storage (Android). Access tokens stay in memory only.
const REFRESH_TOKEN_KEY = 'doseberry.refreshToken';
const USER_KEY = 'doseberry.user';

export type StoredSession = { refreshToken: string; user: AuthUser | null };

export async function readStoredSession(): Promise<StoredSession | null> {
  const [refreshToken, userJson] = await Promise.all([
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.getItemAsync(USER_KEY),
  ]);
  if (!refreshToken) return null;

  let user: AuthUser | null = null;
  try {
    user = userJson ? (JSON.parse(userJson) as AuthUser) : null;
  } catch {
    user = null;
  }
  return { refreshToken, user };
}

export async function writeStoredSession(session: { refreshToken: string; user: AuthUser }) {
  await Promise.all([
    SecureStore.setItemAsync(REFRESH_TOKEN_KEY, session.refreshToken),
    SecureStore.setItemAsync(USER_KEY, JSON.stringify(session.user)),
  ]);
}

export async function clearStoredSession() {
  await Promise.all([
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(USER_KEY),
  ]);
}
