import { createHash } from 'node:crypto';

import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createIdTokenVerifier } from '../src/modules/auth/oauth';
import {
  createTestContext,
  fakeIdToken,
  recordingAppleTokens,
  resetDatabase,
  signUp,
  TEST_PASSWORD,
} from './helpers';

const apple = recordingAppleTokens();
const { app, prisma } = createTestContext({}, { appleTokens: apple });

beforeEach(async () => {
  apple.revoked.length = 0;
  await resetDatabase(prisma);
});
afterAll(() => prisma.$disconnect());

const oauth = (body: Record<string, unknown>) => request(app).post('/v1/auth/oauth').send(body);
const google = (sub: string, extra: Record<string, unknown> = {}) =>
  oauth({ provider: 'google', idToken: fakeIdToken({ sub, ...extra }) });

describe('sign in with Apple / Google', () => {
  it('creates a verified account with its own household on first sign-in', async () => {
    const res = await google('g-1', { email: 'Ana@Example.com' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ana@example.com' });
    expect(res.body.user.emailVerifiedAt).not.toBeNull();

    const auth = { Authorization: `Bearer ${res.body.tokens.accessToken}` };
    const households = await request(app).get('/v1/households').set(auth);
    expect(households.body).toHaveLength(1);
    const me = await request(app).get('/v1/me').set(auth);
    expect(me.body.signInMethods).toEqual({ password: false, providers: ['google'] });
  });

  it('signs in to the same account next time', async () => {
    const first = await google('g-1');
    const second = await google('g-1');
    expect(second.status).toBe(200);
    expect(second.body.user.id).toBe(first.body.user.id);
  });

  it('links to an existing verified account with the same email, keeping its password', async () => {
    const owner = await signUp(app, 'ana@example.com');
    await prisma.user.update({
      where: { id: owner.userId },
      data: { emailVerifiedAt: new Date() },
    });

    const res = await google('g-1', { email: 'ana@example.com' });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(owner.userId);
    const login = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'ana@example.com', password: TEST_PASSWORD });
    expect(login.status).toBe(200);
  });

  it('takes over an unverified account: removes its password and signs out its devices', async () => {
    const squatter = await signUp(app, 'ana@example.com');

    const res = await google('g-1', { email: 'ana@example.com' });
    expect(res.body.user.id).toBe(squatter.userId);
    expect(res.body.user.emailVerifiedAt).not.toBeNull();

    expect((await request(app).get('/v1/me').set(squatter.auth)).status).toBe(401);
    const login = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'ana@example.com', password: TEST_PASSWORD });
    expect(login.status).toBe(401);
  });

  it('needs a verified email to create an account', async () => {
    expect((await google('g-1', { verified: false })).body.error.code).toBe('OAUTH_EMAIL_REQUIRED');
    expect((await google('g-2', { email: null })).status).toBe(400);
  });

  it('rejects a bad token', async () => {
    const res = await oauth({ provider: 'google', idToken: 'not-a-token' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('OAUTH_INVALID');
  });

  it('keeps Apple and Google accounts with the same id apart', async () => {
    const g = await google('same');
    const a = await oauth({
      provider: 'apple',
      idToken: fakeIdToken({ sub: 'same', email: 'other@example.com' }),
      nonce: 'n'.repeat(32),
    });
    expect(a.body.user.id).not.toBe(g.body.user.id);
  });
});

describe('account deletion with Apple / Google', () => {
  it('needs a fresh sign-in with the linked account, then revokes Apple’s link', async () => {
    const res = await oauth({
      provider: 'apple',
      idToken: fakeIdToken({ sub: 'a-1' }),
      nonce: 'n'.repeat(32),
      authorizationCode: 'code-1',
    });
    const auth = { Authorization: `Bearer ${res.body.tokens.accessToken}` };

    const wrong = await request(app)
      .delete('/v1/me')
      .set(auth)
      .send({ oauth: { provider: 'apple', idToken: fakeIdToken({ sub: 'a-2' }) } });
    expect(wrong.status).toBe(401);

    const ok = await request(app)
      .delete('/v1/me')
      .set(auth)
      .send({ oauth: { provider: 'apple', idToken: fakeIdToken({ sub: 'a-1' }) } });
    expect(ok.status).toBe(204);
    expect(apple.revoked).toEqual(['refresh-for-code-1']);
    expect(await prisma.authIdentity.count()).toBe(0);

    // The same Apple account can start over with a new account.
    const again = await oauth({
      provider: 'apple',
      idToken: fakeIdToken({ sub: 'a-1' }),
      nonce: 'n'.repeat(32),
    });
    expect(again.status).toBe(201);
    expect(again.body.user.id).not.toBe(res.body.user.id);
  });
});

describe('ID token checks', () => {
  async function provider() {
    const { publicKey, privateKey } = await generateKeyPair('RS256');
    const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'RS256' };
    return { keys: createLocalJWKSet({ keys: [jwk] }), privateKey };
  }

  it('accepts Google tokens for our client ids only, from Google only', async () => {
    const { keys, privateKey } = await provider();
    const verify = createIdTokenVerifier(
      { GOOGLE_CLIENT_IDS: ['web-id'], APPLE_BUNDLE_ID: 'com.doseberry.app' },
      { google: keys },
    );
    const sign = (aud: string, iss = 'https://accounts.google.com') =>
      new SignJWT({ email: 'Ana@Example.com', email_verified: true })
        .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
        .setSubject('g-1')
        .setIssuer(iss)
        .setAudience(aud)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey);

    await expect(verify({ provider: 'google', idToken: await sign('web-id') })).resolves.toEqual({
      provider: 'google',
      subject: 'g-1',
      email: 'ana@example.com',
      emailVerified: true,
    });
    await expect(verify({ provider: 'google', idToken: await sign('other') })).rejects.toThrow();
    await expect(
      verify({ provider: 'google', idToken: await sign('web-id', 'https://evil.example') }),
    ).rejects.toThrow();
  });

  it('checks Apple’s nonce', async () => {
    const { keys, privateKey } = await provider();
    const verify = createIdTokenVerifier(
      { GOOGLE_CLIENT_IDS: [], APPLE_BUNDLE_ID: 'com.doseberry.app' },
      { apple: keys },
    );
    const nonce = 'a-random-nonce-of-some-length';
    const idToken = await new SignJWT({
      nonce: createHash('sha256').update(nonce).digest('hex'),
      email: 'x@privaterelay.appleid.com',
      email_verified: 'true',
    })
      .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
      .setSubject('a-1')
      .setIssuer('https://appleid.apple.com')
      .setAudience('com.doseberry.app')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);

    await expect(verify({ provider: 'apple', idToken, nonce })).resolves.toMatchObject({
      subject: 'a-1',
      emailVerified: true,
    });
    await expect(
      verify({ provider: 'apple', idToken, nonce: 'another-nonce-of-some-length' }),
    ).rejects.toThrow();
  });

  it('reports Google sign-in as unavailable without client ids', async () => {
    const verify = createIdTokenVerifier({ GOOGLE_CLIENT_IDS: [], APPLE_BUNDLE_ID: 'x' });
    await expect(verify({ provider: 'google', idToken: 'x' })).rejects.toMatchObject({
      code: 'OAUTH_UNAVAILABLE',
    });
  });
});
