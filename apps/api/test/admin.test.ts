import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import type { Newsletter } from '../src/lib/newsletter';
import { createTestContext, resetDatabase, signUp } from './helpers';

const subscribed: string[] = [];
const newsletter: Newsletter = {
  enabled: true,
  async subscribe(email) {
    subscribed.push(email);
  },
};

const ADMIN = 'owner@doseberry.test';
const { app, prisma } = createTestContext({ ADMIN_EMAILS: [ADMIN] }, { newsletter });

beforeEach(async () => {
  subscribed.length = 0;
  await resetDatabase(prisma);
});
afterAll(() => prisma.$disconnect());

async function signUpAdmin(verified = true) {
  const admin = await signUp(app, ADMIN);
  if (verified) {
    await prisma.user.update({
      where: { id: admin.userId },
      data: { emailVerifiedAt: new Date() },
    });
  }
  return admin;
}

describe('website requests', () => {
  it('stores a deletion request once per open address', async () => {
    for (let i = 0; i < 2; i++) {
      const res = await request(app)
        .post('/v1/support-requests')
        .send({ kind: 'DELETION', email: ' Someone@Example.com ' });
      expect(res.status).toBe(202);
    }
    const rows = await prisma.supportRequest.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'DELETION', email: 'someone@example.com' });
  });

  it('drops requests that fill the hidden field', async () => {
    const res = await request(app)
      .post('/v1/support-requests')
      .send({ kind: 'SUPPORT', email: 'bot@example.com', website: '' });
    expect(res.status).toBe(202);
    const bot = await request(app)
      .post('/v1/support-requests')
      .send({ kind: 'SUPPORT', email: 'bot@example.com', website: 'spam' });
    expect(bot.status).toBe(400);
    expect(await prisma.supportRequest.count()).toBe(1);
  });

  it('rejects a bad email', async () => {
    const res = await request(app)
      .post('/v1/support-requests')
      .send({ kind: 'SUPPORT', email: 'nope' });
    expect(res.status).toBe(400);
  });

  it('signs up for the newsletter', async () => {
    const res = await request(app).post('/v1/newsletter').send({ email: 'Fan@Example.com' });
    expect(res.status).toBe(204);
    expect(subscribed).toEqual(['fan@example.com']);
  });

  it('says the newsletter is closed without Resend', async () => {
    const closed = createTestContext();
    const res = await request(closed.app).post('/v1/newsletter').send({ email: 'a@example.com' });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('NEWSLETTER_UNAVAILABLE');
    await closed.prisma.$disconnect();
  });
});

describe('admin', () => {
  it('is closed to signed-out people, regular users and unverified admins', async () => {
    expect((await request(app).get('/v1/admin/stats')).status).toBe(401);
    const user = await signUp(app, 'user@example.com');
    expect((await request(app).get('/v1/admin/stats').set(user.auth)).status).toBe(403);
    const unverified = await signUpAdmin(false);
    expect((await request(app).get('/v1/admin/stats').set(unverified.auth)).status).toBe(403);
  });

  it('returns counts only', async () => {
    await signUp(app, 'user@example.com');
    const admin = await signUpAdmin();
    await request(app).post('/v1/support-requests').send({ kind: 'SUPPORT', email: 'q@x.com' });

    const res = await request(app).get('/v1/admin/stats').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({
      users: { total: 2, verified: 1, last7Days: 2, last30Days: 2 },
      households: 2,
      pets: 0,
      medications: 0,
      doseEventsLast7Days: 0,
      openSupportRequests: 1,
    });
    expect(JSON.stringify(res.body)).not.toContain('@');
  });

  it('lists and resolves website requests', async () => {
    const admin = await signUpAdmin();
    await signUp(app, 'leaving@example.com');
    await request(app)
      .post('/v1/support-requests')
      .send({ kind: 'DELETION', email: 'leaving@example.com', message: 'Lost my phone' });

    const open = await request(app).get('/v1/admin/support-requests?status=OPEN').set(admin.auth);
    expect(open.body).toHaveLength(1);
    expect(open.body[0]).toMatchObject({
      kind: 'DELETION',
      email: 'leaving@example.com',
      message: 'Lost my phone',
      hasAccount: true,
      status: 'OPEN',
    });

    const done = await request(app)
      .patch(`/v1/admin/support-requests/${open.body[0].id}`)
      .set(admin.auth)
      .send({ status: 'DONE' });
    expect(done.status).toBe(204);
    const after = await request(app).get('/v1/admin/support-requests?status=OPEN').set(admin.auth);
    expect(after.body).toHaveLength(0);

    const missing = await request(app)
      .patch('/v1/admin/support-requests/not-a-uuid')
      .set(admin.auth)
      .send({ status: 'DONE' });
    expect(missing.status).toBe(404);
  });

  it('manages feature flags the app can read', async () => {
    const admin = await signUpAdmin();
    const on = await request(app)
      .put('/v1/admin/flags/today.streaks')
      .set(admin.auth)
      .send({ enabled: true, description: 'Streak badge on Today' });
    expect(on.status).toBe(200);
    await request(app).put('/v1/admin/flags/beta_export').set(admin.auth).send({ enabled: false });

    expect((await request(app).get('/v1/flags')).body).toEqual({ 'today.streaks': true });
    const list = await request(app).get('/v1/admin/flags').set(admin.auth);
    expect(list.body.map((f: { key: string }) => f.key)).toEqual(['beta_export', 'today.streaks']);

    const bad = await request(app)
      .put('/v1/admin/flags/Bad Key')
      .set(admin.auth)
      .send({ enabled: true });
    expect(bad.status).toBe(400);

    await request(app).delete('/v1/admin/flags/today.streaks').set(admin.auth);
    expect((await request(app).get('/v1/flags')).body).toEqual({});
  });
});
