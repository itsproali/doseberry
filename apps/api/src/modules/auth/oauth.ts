import { createHash } from 'node:crypto';

import { AUTH_ERROR_CODES, type OAuthProvider } from '@doseberry/shared';
import {
  createRemoteJWKSet,
  importPKCS8,
  type JWTPayload,
  type JWTVerifyGetKey,
  jwtVerify,
  SignJWT,
} from 'jose';

import type { Env } from '../../config/env';
import { AppError } from '../../lib/errors';

/** What a valid Apple/Google ID token tells us. */
export type VerifiedIdentity = {
  provider: OAuthProvider;
  /** The provider's stable user id (`sub`). */
  subject: string;
  /** Lowercased; null when the provider didn't share one. */
  email: string | null;
  emailVerified: boolean;
};

export type IdTokenVerifier = (input: {
  provider: OAuthProvider;
  idToken: string;
  nonce?: string;
}) => Promise<VerifiedIdentity>;

const PROVIDERS = {
  apple: {
    jwksUrl: 'https://appleid.apple.com/auth/keys',
    issuers: ['https://appleid.apple.com'],
  },
  google: {
    jwksUrl: 'https://www.googleapis.com/oauth2/v3/certs',
    issuers: ['https://accounts.google.com', 'accounts.google.com'],
  },
} as const;

export const oauthInvalid = () =>
  new AppError(401, AUTH_ERROR_CODES.OAUTH_INVALID, 'Sign-in failed, try again');

const oauthUnavailable = () =>
  new AppError(503, AUTH_ERROR_CODES.OAUTH_UNAVAILABLE, 'This sign-in option isn’t available');

/** Apple sends `email_verified` as a string, Google as a boolean. */
const truthy = (value: unknown) => value === true || value === 'true';

const sha256Hex = (value: string) => createHash('sha256').update(value).digest('hex');

/**
 * Checks ID tokens against the provider's published keys, issuer, audience and expiry.
 * `keys` replaces the remote key sets in tests.
 */
export function createIdTokenVerifier(
  env: Pick<Env, 'GOOGLE_CLIENT_IDS' | 'APPLE_BUNDLE_ID'>,
  keys: Partial<Record<OAuthProvider, JWTVerifyGetKey>> = {},
): IdTokenVerifier {
  const keySets: Record<OAuthProvider, JWTVerifyGetKey> = {
    apple: keys.apple ?? createRemoteJWKSet(new URL(PROVIDERS.apple.jwksUrl)),
    google: keys.google ?? createRemoteJWKSet(new URL(PROVIDERS.google.jwksUrl)),
  };
  const audiences: Record<OAuthProvider, string[]> = {
    apple: [env.APPLE_BUNDLE_ID],
    google: env.GOOGLE_CLIENT_IDS,
  };

  return async ({ provider, idToken, nonce }) => {
    if (audiences[provider].length === 0) throw oauthUnavailable();
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(idToken, keySets[provider], {
        issuer: [...PROVIDERS[provider].issuers],
        audience: audiences[provider],
        clockTolerance: 60,
      }));
    } catch {
      throw oauthInvalid();
    }
    if (!payload.sub) throw oauthInvalid();
    // Apple: the app sent SHA-256(nonce) to Apple, which puts it in the token.
    if (provider === 'apple' && (!nonce || payload['nonce'] !== sha256Hex(nonce))) {
      throw oauthInvalid();
    }
    const email = typeof payload['email'] === 'string' ? payload['email'].toLowerCase() : null;
    return {
      provider,
      subject: payload.sub,
      email,
      emailVerified: !!email && truthy(payload['email_verified']),
    };
  };
}

/** Apple's token endpoints, needed only to revoke the link when an account is deleted. */
export type AppleTokenClient = {
  enabled: boolean;
  /** Swaps a one-time authorization code for a refresh token. Null when it can't. */
  exchangeCode(code: string): Promise<string | null>;
  /** Tells Apple the app no longer uses this account. Best effort. */
  revoke(refreshToken: string): Promise<void>;
};

export function createAppleTokenClient(
  env: Pick<Env, 'APPLE_BUNDLE_ID' | 'APPLE_TEAM_ID' | 'APPLE_KEY_ID' | 'APPLE_PRIVATE_KEY'>,
): AppleTokenClient {
  const { APPLE_TEAM_ID: teamId, APPLE_KEY_ID: keyId, APPLE_PRIVATE_KEY: rawKey } = env;
  if (!teamId || !keyId || !rawKey) {
    return { enabled: false, exchangeCode: async () => null, revoke: async () => {} };
  }

  const clientId = env.APPLE_BUNDLE_ID;
  const privateKey = importPKCS8(rawKey.replace(/\\n/g, '\n'), 'ES256');

  async function clientSecret() {
    return new SignJWT({})
      .setProtectedHeader({ alg: 'ES256', kid: keyId })
      .setIssuer(teamId!)
      .setSubject(clientId)
      .setAudience('https://appleid.apple.com')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(await privateKey);
  }

  async function post(path: string, form: Record<string, string>) {
    return fetch(`https://appleid.apple.com/auth/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: await clientSecret(),
        ...form,
      }),
    });
  }

  return {
    enabled: true,
    async exchangeCode(code) {
      try {
        const res = await post('token', { code, grant_type: 'authorization_code' });
        if (!res.ok) return null;
        const body = (await res.json()) as { refresh_token?: unknown };
        return typeof body.refresh_token === 'string' ? body.refresh_token : null;
      } catch {
        return null;
      }
    },
    async revoke(refreshToken) {
      try {
        const res = await post('revoke', { token: refreshToken, token_type_hint: 'refresh_token' });
        if (!res.ok) console.error(`apple: revoke failed (${res.status})`);
      } catch {
        console.error('apple: revoke failed (network)');
      }
    },
  };
}
