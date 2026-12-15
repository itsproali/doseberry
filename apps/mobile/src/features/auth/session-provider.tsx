import { AUTH_ERROR_CODES, type AuthResponse, type AuthUser } from '@doseberry/shared';
import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import { ApiError, apiRequest } from '@/lib/api-client';

import * as authApi from './auth-api';
import { clearStoredSession, readStoredSession, writeStoredSession } from './token-storage';

type Status = 'loading' | 'signedOut' | 'signedIn';
type Credentials = { email: string; password: string };
type RequestOptions = Parameters<typeof apiRequest>[1];

type Session = {
  status: Status;
  user: AuthUser | null;
  signIn: (credentials: Credentials) => Promise<void>;
  signUp: (credentials: Credentials) => Promise<void>;
  signOut: () => Promise<void>;
  /** Calls the API as the signed-in user, refreshing the access token when needed. */
  authRequest: <T>(path: string, options?: Omit<RequestOptions, 'accessToken'>) => Promise<T>;
};

const SessionContext = createContext<Session | null>(null);

/** Refresh slightly before expiry so a request never goes out with an expiring token. */
const EXPIRY_MARGIN_MS = 30_000;
const STARTUP_REFRESH_TIMEOUT_MS = 8_000;

type AccessToken = { token: string; expiresAt: number };

function isRejectedSession(err: unknown): boolean {
  return (
    err instanceof ApiError &&
    (err.code === AUTH_ERROR_CODES.INVALID_REFRESH_TOKEN ||
      err.code === AUTH_ERROR_CODES.UNAUTHENTICATED)
  );
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const accessTokenRef = useRef<AccessToken | null>(null);
  const refreshInFlight = useRef<Promise<AccessToken> | null>(null);

  const applyAuthResponse = useCallback(async (res: AuthResponse) => {
    accessTokenRef.current = {
      token: res.tokens.accessToken,
      expiresAt: Date.parse(res.tokens.accessTokenExpiresAt),
    };
    await writeStoredSession({ refreshToken: res.tokens.refreshToken, user: res.user });
    setUser(res.user);
    setStatus('signedIn');
    return accessTokenRef.current;
  }, []);

  const clearSession = useCallback(async () => {
    accessTokenRef.current = null;
    await clearStoredSession();
    setUser(null);
    setStatus('signedOut');
  }, []);

  /** One refresh at a time: concurrent callers share the same promise. */
  const refreshAccessToken = useCallback(
    (signal?: AbortSignal): Promise<AccessToken> => {
      refreshInFlight.current ??= (async () => {
        try {
          const stored = await readStoredSession();
          if (!stored)
            throw new ApiError(401, AUTH_ERROR_CODES.INVALID_REFRESH_TOKEN, 'No session');
          return await applyAuthResponse(await authApi.refresh(stored.refreshToken, signal));
        } catch (err) {
          if (isRejectedSession(err)) await clearSession();
          throw err;
        } finally {
          refreshInFlight.current = null;
        }
      })();
      return refreshInFlight.current;
    },
    [applyAuthResponse, clearSession],
  );

  // Restore the session on launch (the splash screen stays up while status is 'loading').
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await readStoredSession();
      if (!stored) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), STARTUP_REFRESH_TIMEOUT_MS);
      try {
        await refreshAccessToken(controller.signal);
      } catch (err) {
        // Offline or server unreachable: keep the user signed in with the cached profile so
        // in-app schedules stay usable. API calls will retry the refresh later.
        if (!cancelled && !isRejectedSession(err) && stored.user) {
          setUser(stored.user);
          setStatus('signedIn');
        } else if (!cancelled && !isRejectedSession(err)) {
          setStatus('signedOut');
        }
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshAccessToken]);

  const authRequest = useCallback(
    async <T,>(path: string, options: Omit<RequestOptions, 'accessToken'> = {}): Promise<T> => {
      let access = accessTokenRef.current;
      if (!access || access.expiresAt - EXPIRY_MARGIN_MS <= Date.now()) {
        access = await refreshAccessToken();
      }
      try {
        return await apiRequest<T>(path, { ...options, accessToken: access.token });
      } catch (err) {
        // The token can still be rejected early (e.g. clock skew); refresh once and retry.
        if (err instanceof ApiError && err.code === AUTH_ERROR_CODES.UNAUTHENTICATED) {
          const renewed = await refreshAccessToken();
          return apiRequest<T>(path, { ...options, accessToken: renewed.token });
        }
        throw err;
      }
    },
    [refreshAccessToken],
  );

  const value = useMemo<Session>(
    () => ({
      status,
      user,
      authRequest,
      signIn: async (credentials) => {
        await applyAuthResponse(await authApi.login(credentials));
      },
      signUp: async (credentials) => {
        await applyAuthResponse(await authApi.register(credentials));
      },
      signOut: async () => {
        const stored = await readStoredSession();
        // Revoke on the server, but never block signing out on the network.
        if (stored) authApi.logout(stored.refreshToken).catch(() => {});
        await clearSession();
      },
    }),
    [status, user, authRequest, applyAuthResponse, clearSession],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}

export function useSession(): Session {
  const session = use(SessionContext);
  if (!session) throw new Error('useSession must be used inside <SessionProvider>');
  return session;
}
