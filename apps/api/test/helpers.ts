import type { Express } from 'express';

import { type AppDeps, createApp } from '../src/app';
import { createPrismaClient, type PrismaClient } from '../src/db/prisma';
import type { EmailMessage, Mailer } from '../src/lib/mailer';
import {
  type AppleTokenClient,
  type IdTokenVerifier,
  oauthInvalid,
} from '../src/modules/auth/oauth';
import { testDatabaseUrl } from './test-db';

export const TEST_PASSWORD = 'correct horse battery staple';

export function createTestContext(
  envOverrides: Partial<AppDeps['env']> = {},
  options: Pick<AppDeps, 'now' | 'mailer' | 'verifyIdToken' | 'appleTokens' | 'newsletter'> = {},
): {
  app: Express;
  prisma: PrismaClient;
} {
  const prisma = createPrismaClient(testDatabaseUrl());
  const app = createApp({
    prisma,
    now: options.now,
    mailer: options.mailer,
    verifyIdToken: options.verifyIdToken ?? fakeIdTokenVerifier,
    appleTokens: options.appleTokens,
    newsletter: options.newsletter,
    env: {
      NODE_ENV: 'test',
      CORS_ORIGINS: [],
      JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
      ACCESS_TOKEN_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      AUTH_RATE_LIMIT: 1000,
      EMAIL_PROVIDER: 'disabled',
      TRUST_PROXY: 0,
      GOOGLE_CLIENT_IDS: [],
      APPLE_BUNDLE_ID: 'com.doseberry.app',
      ADMIN_EMAILS: [],
      ...envOverrides,
    },
  });
  return { app, prisma };
}

/** Empties every application table between tests. */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}

/** Registers a user and returns a bearer header plus their auto-created household. */
export async function signUp(app: Express, email: string) {
  const { default: request } = await import('supertest');
  const res = await request(app).post('/v1/auth/register').send({ email, password: TEST_PASSWORD });
  if (res.status !== 201) throw new Error(`register failed: ${res.status}`);
  const auth = { Authorization: `Bearer ${res.body.tokens.accessToken}` };
  const households = await request(app).get('/v1/households').set(auth);
  return {
    auth,
    userId: res.body.user.id as string,
    householdId: households.body[0].id as string,
  };
}

/** A mailer that keeps what it was asked to send, for tests. */
export function recordingMailer(): Mailer & { sent: EmailMessage[]; lastCode: () => string } {
  const sent: EmailMessage[] = [];
  return {
    enabled: true,
    sent,
    async send(message) {
      sent.push(message);
    },
    lastCode() {
      const code = /\b(\d{6})\b/.exec(sent.at(-1)?.text ?? '')?.[1];
      if (!code) throw new Error('no code in the last email');
      return code;
    },
  };
}

type FakeIdentity = {
  provider?: 'apple' | 'google';
  sub: string;
  email?: string | null;
  verified?: boolean;
};

/** A fake ID token: the identity, as JSON, after "fake.". Anything else is rejected. */
export function fakeIdToken(identity: FakeIdentity): string {
  return `fake.${Buffer.from(JSON.stringify(identity)).toString('base64url')}`;
}

/** Stands in for Apple's and Google's signature checks in tests. */
export const fakeIdTokenVerifier: IdTokenVerifier = async ({ provider, idToken }) => {
  if (!idToken.startsWith('fake.')) throw oauthInvalid();
  const identity = JSON.parse(
    Buffer.from(idToken.slice(5), 'base64url').toString(),
  ) as FakeIdentity;
  if (identity.provider && identity.provider !== provider) throw oauthInvalid();
  const email = identity.email === undefined ? `${identity.sub}@example.com` : identity.email;
  return { provider, subject: identity.sub, email, emailVerified: identity.verified ?? true };
};

/** Records Apple calls instead of making them. */
export function recordingAppleTokens(): AppleTokenClient & { revoked: string[] } {
  const revoked: string[] = [];
  return {
    enabled: true,
    revoked,
    exchangeCode: async (code) => `refresh-for-${code}`,
    revoke: async (token) => {
      revoked.push(token);
    },
  };
}
