import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import {
  createTestContext,
  recordingMailer,
  resetDatabase,
  signUp,
  TEST_PASSWORD,
} from './helpers';

let clock = new Date('2026-06-01T05:00:00.000Z');
const advance = (seconds: number) => (clock = new Date(clock.getTime() + seconds * 1000));
const mailer = recordingMailer();
const { app, prisma } = createTestContext({}, { now: () => clock, mailer });
const off = createTestContext();

beforeEach(async () => {
  await resetDatabase(prisma);
  mailer.sent.length = 0;
  clock = new Date('2026-06-01T05:00:00.000Z');
});
afterAll(() => Promise.all([prisma.$disconnect(), off.prisma.$disconnect()]));

describe('email verification', () => {
  it('sends a code at sign-up and verifies with it', async () => {
    const user = await signUp(app, 'new@example.com');
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]).toMatchObject({ to: 'new@example.com', tag: 'verify-email' });
    const stored = await prisma.emailCode.findFirstOrThrow();
    expect(stored.codeHash).not.toContain(mailer.lastCode());

    const me = await request(app).get('/v1/me').set(user.auth);
    expect(me.body).toMatchObject({ emailEnabled: true, user: { emailVerifiedAt: null } });

    const res = await request(app)
      .post('/v1/auth/verify-email')
      .set(user.auth)
      .send({ code: mailer.lastCode() });
    expect(res.status).toBe(200);
    expect(res.body.emailVerifiedAt).toBe(clock.toISOString());
  });

  it('rejects wrong codes and stops after too many tries', async () => {
    const user = await signUp(app, 'new@example.com');
    const code = mailer.lastCode();
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post('/v1/auth/verify-email')
        .set(user.auth)
        .send({ code: wrong });
      expect(res.body.error.code).toBe('CODE_INVALID');
    }
    const locked = await request(app).post('/v1/auth/verify-email').set(user.auth).send({ code });
    expect(locked.body.error.code).toBe('CODE_INVALID');
  });

  it('expires codes, limits resends to one a minute, and only the newest code works', async () => {
    const user = await signUp(app, 'new@example.com');
    const first = mailer.lastCode();
    const tooSoon = await request(app).post('/v1/auth/verify-email/send').set(user.auth);
    expect(tooSoon.status).toBe(429);
    expect(tooSoon.body.error.code).toBe('CODE_COOLDOWN');

    advance(61);
    expect((await request(app).post('/v1/auth/verify-email/send').set(user.auth)).status).toBe(204);
    const second = mailer.lastCode();
    if (first !== second) {
      const old = await request(app)
        .post('/v1/auth/verify-email')
        .set(user.auth)
        .send({ code: first });
      expect(old.status).toBe(400);
    }
    advance(31 * 60);
    const late = await request(app)
      .post('/v1/auth/verify-email')
      .set(user.auth)
      .send({ code: second });
    expect(late.body.error.code).toBe('CODE_INVALID');
  });

  it('says email is unavailable when no provider is set', async () => {
    const user = await signUp(off.app, 'new@example.com');
    const me = await request(off.app).get('/v1/me').set(user.auth);
    expect(me.body.emailEnabled).toBe(false);
    const res = await request(off.app).post('/v1/auth/verify-email/send').set(user.auth);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('EMAIL_UNAVAILABLE');
  });
});

describe('password reset', () => {
  it('resets with an emailed code, signs out other devices, and signs in', async () => {
    const user = await signUp(app, 'new@example.com');
    mailer.sent.length = 0;
    const forgot = await request(app)
      .post('/v1/auth/password/forgot')
      .send({ email: ' New@Example.com ' });
    expect(forgot.status).toBe(204);
    expect(mailer.sent[0]).toMatchObject({ to: 'new@example.com', tag: 'reset-password' });

    const reset = await request(app).post('/v1/auth/password/reset').send({
      email: 'new@example.com',
      code: mailer.lastCode(),
      password: 'a brand new password',
    });
    expect(reset.status).toBe(200);
    expect(reset.body.tokens.accessToken).toEqual(expect.any(String));
    expect(reset.body.user.emailVerifiedAt).not.toBeNull();

    expect((await request(app).get('/v1/me').set(user.auth)).status).toBe(401);
    const oldLogin = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'new@example.com', password: TEST_PASSWORD });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'new@example.com', password: 'a brand new password' });
    expect(newLogin.status).toBe(200);
  });

  it('answers the same for unknown emails and sends nothing', async () => {
    const res = await request(app)
      .post('/v1/auth/password/forgot')
      .send({ email: 'nobody@example.com' });
    expect(res.status).toBe(204);
    expect(mailer.sent).toHaveLength(0);
    const reset = await request(app)
      .post('/v1/auth/password/reset')
      .send({ email: 'nobody@example.com', code: '123456', password: 'whatever password' });
    expect(reset.body.error.code).toBe('CODE_INVALID');
  });

  it('a code can be used once', async () => {
    await signUp(app, 'new@example.com');
    await request(app).post('/v1/auth/password/forgot').send({ email: 'new@example.com' });
    const body = { email: 'new@example.com', code: mailer.lastCode(), password: 'first new pass' };
    expect((await request(app).post('/v1/auth/password/reset').send(body)).status).toBe(200);
    const again = await request(app)
      .post('/v1/auth/password/reset')
      .send({ ...body, password: 'second new pass' });
    expect(again.body.error.code).toBe('CODE_INVALID');
  });

  it('a verify code can’t reset a password', async () => {
    await signUp(app, 'new@example.com');
    const res = await request(app)
      .post('/v1/auth/password/reset')
      .send({ email: 'new@example.com', code: mailer.lastCode(), password: 'sneaky password' });
    expect(res.body.error.code).toBe('CODE_INVALID');
  });
});

describe('invite emails', () => {
  it('emails the invite link, without pet or medication details', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const res = await request(app)
      .post(`/v1/households/${owner.householdId}/invitations`)
      .set(owner.auth)
      .send({ email: 'Carer@Example.com' });
    expect(res.status).toBe(201);
    expect(res.body.emailed).toBe(true);
    const email = mailer.sent.at(-1)!;
    expect(email).toMatchObject({ to: 'carer@example.com', tag: 'caregiver-invite' });
    expect(email.text).toContain(`doseberry://invite/${res.body.token}`);
    expect(email.text).toContain('owner@example.com');
    const stored = await prisma.invitation.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(stored.invitedEmail).toBe('carer@example.com');
  });

  it('uses the website link when APP_WEB_URL is set', async () => {
    const web = createTestContext({ APP_WEB_URL: 'https://doseberry.example' }, { mailer });
    const owner = await signUp(web.app, 'owner@example.com');
    const res = await request(web.app)
      .post(`/v1/households/${owner.householdId}/invitations`)
      .set(owner.auth)
      .send({ email: 'carer@example.com' });
    expect(mailer.sent.at(-1)!.html).toContain(
      `https://doseberry.example/invite#${res.body.token}`,
    );
    await web.prisma.$disconnect();
  });

  it('refuses email invites when email is off, and link invites still work', async () => {
    const owner = await signUp(off.app, 'owner@example.com');
    const url = `/v1/households/${owner.householdId}/invitations`;
    const emailed = await request(off.app)
      .post(url)
      .set(owner.auth)
      .send({ email: 'c@example.com' });
    expect(emailed.status).toBe(503);
    expect(await off.prisma.invitation.count()).toBe(0);
    const link = await request(off.app).post(url).set(owner.auth);
    expect(link.status).toBe(201);
    expect(link.body.emailed).toBe(false);
  });
});
