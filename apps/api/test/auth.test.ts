import type { AuthResponse } from '@doseberry/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { TEST_PASSWORD, createTestContext, resetDatabase } from './helpers';

const { app, prisma } = createTestContext();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

async function register(email = 'owner@example.com', password = TEST_PASSWORD) {
  const res = await request(app).post('/v1/auth/register').send({ email, password });
  return res as typeof res & { body: AuthResponse };
}

describe('POST /v1/auth/register', () => {
  it('creates an account, normalizes the email and returns tokens', async () => {
    const res = await register('  Owner@Example.COM ');

    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'owner@example.com', emailVerifiedAt: null });
    expect(res.body.tokens.accessToken).toEqual(expect.any(String));
    expect(res.body.tokens.refreshToken).toEqual(expect.any(String));
    expect(JSON.stringify(res.body)).not.toContain('passwordHash');

    const user = await prisma.user.findUniqueOrThrow({ where: { email: 'owner@example.com' } });
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    // Only the hash of the refresh token is stored.
    const session = await prisma.session.findFirstOrThrow({ where: { userId: user.id } });
    expect(session.refreshTokenHash).not.toBe(res.body.tokens.refreshToken);
  });

  it('rejects a duplicate email', async () => {
    await register();
    const res = await register('OWNER@example.com');
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'EMAIL_TAKEN' } });
  });

  it('rejects an invalid email or a short password with actionable details', async () => {
    const res = await request(app)
      .post('/v1/auth/register')
      .send({ email: 'not-an-email', password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    const paths = res.body.error.details.map((issue: { path: string[] }) => issue.path[0]);
    expect(paths).toEqual(expect.arrayContaining(['email', 'password']));
    // The submitted password is never echoed back.
    expect(JSON.stringify(res.body)).not.toContain('short');
  });
});

describe('POST /v1/auth/login', () => {
  it('signs in with the right password', async () => {
    await register();
    const res = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'OWNER@example.com', password: TEST_PASSWORD, device: { platform: 'ios' } });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('owner@example.com');
  });

  it('gives the same error for a wrong password and an unknown email', async () => {
    await register();
    const wrongPassword = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'owner@example.com', password: 'wrong password' });
    const unknownEmail = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'nobody@example.com', password: TEST_PASSWORD });

    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toMatchObject({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect',
      });
    }
  });
});

describe('GET /v1/me', () => {
  it('returns the signed-in user', async () => {
    const { body } = await register();
    const res = await request(app)
      .get('/v1/me')
      .set('Authorization', `Bearer ${body.tokens.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      user: body.user,
      signInMethods: { password: true, providers: [] },
      emailEnabled: false,
      memberships: [
        { householdId: expect.any(String), householdName: 'My household', role: 'OWNER' },
      ],
    });
  });

  it('rejects missing, malformed and forged tokens', async () => {
    const forged =
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4Iiwic2lkIjoieSJ9.c2lnbmF0dXJlLWJ5LWFuLWF0dGFja2Vy';
    for (const header of [undefined, 'Bearer', 'Bearer not-a-jwt', `Bearer ${forged}`]) {
      const req = request(app).get('/v1/me');
      const res = header ? await req.set('Authorization', header) : await req;
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    }
  });
});

describe('POST /v1/auth/refresh', () => {
  it('rotates the refresh token: the new one works and the old one stops working', async () => {
    const { body } = await register();
    const first = body.tokens.refreshToken;

    const rotated = await request(app).post('/v1/auth/refresh').send({ refreshToken: first });
    expect(rotated.status).toBe(200);
    const second = rotated.body.tokens.refreshToken;
    expect(second).not.toBe(first);

    const reused = await request(app).post('/v1/auth/refresh').send({ refreshToken: first });
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('INVALID_REFRESH_TOKEN');

    const again = await request(app).post('/v1/auth/refresh').send({ refreshToken: second });
    expect(again.status).toBe(200);
  });

  it('rejects an expired session', async () => {
    const { body } = await register();
    await prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await request(app)
      .post('/v1/auth/refresh')
      .send({ refreshToken: body.tokens.refreshToken });
    expect(res.status).toBe(401);
  });
});

describe('POST /v1/auth/logout', () => {
  it('revokes the session for both the refresh token and the access token', async () => {
    const { body } = await register();
    const logout = await request(app)
      .post('/v1/auth/logout')
      .send({ refreshToken: body.tokens.refreshToken });
    expect(logout.status).toBe(204);

    const refresh = await request(app)
      .post('/v1/auth/refresh')
      .send({ refreshToken: body.tokens.refreshToken });
    expect(refresh.status).toBe(401);

    // The access token has not expired yet, but its session is revoked.
    const me = await request(app)
      .get('/v1/me')
      .set('Authorization', `Bearer ${body.tokens.accessToken}`);
    expect(me.status).toBe(401);
  });

  it('succeeds for an unknown token without revealing anything', async () => {
    const res = await request(app).post('/v1/auth/logout').send({ refreshToken: 'nope' });
    expect(res.status).toBe(204);
  });
});

describe('rate limiting', () => {
  it('limits repeated login attempts', async () => {
    const { app: limitedApp, prisma: limitedPrisma } = createTestContext({ AUTH_RATE_LIMIT: 2 });
    try {
      const attempt = () =>
        request(limitedApp)
          .post('/v1/auth/login')
          .send({ email: 'x@example.com', password: 'whatever' });
      expect((await attempt()).status).toBe(401);
      expect((await attempt()).status).toBe(401);
      const blocked = await attempt();
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe('RATE_LIMITED');
    } finally {
      await limitedPrisma.$disconnect();
    }
  });
});
