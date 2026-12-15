import { MAX_CAREGIVERS } from '@doseberry/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

const { app, prisma } = createTestContext();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

async function invite(auth: Record<string, string>, householdId: string) {
  return request(app).post(`/v1/households/${householdId}/invitations`).set(auth);
}

describe('caregiver invitations', () => {
  it('lets a caregiver join, see and log, but not manage members (acceptance 7)', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const created = await invite(owner.auth, owner.householdId);
    expect(created.status).toBe(201);
    expect(created.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const stored = await prisma.invitation.findUniqueOrThrow({ where: { id: created.body.id } });
    expect(stored.tokenHash).not.toContain(created.body.token);

    const preview = await request(app)
      .post('/v1/invitations/preview')
      .send({ token: created.body.token });
    expect(preview.body).toMatchObject({
      householdName: 'My household',
      invitedBy: 'owner@example.com',
    });

    const carer = await signUp(app, 'carer@example.com');
    const accept = await request(app)
      .post('/v1/invitations/accept')
      .set(carer.auth)
      .send({ token: created.body.token });
    expect(accept.status).toBe(200);
    expect(accept.body).toEqual({ id: owner.householdId, name: 'My household', role: 'CAREGIVER' });

    const pets = await request(app).get(`/v1/households/${owner.householdId}/pets`).set(carer.auth);
    expect(pets.status).toBe(200);

    // Single use.
    const again = await request(app)
      .post('/v1/invitations/accept')
      .set((await signUp(app, 'third@example.com')).auth)
      .send({ token: created.body.token });
    expect(again.status).toBe(410);
    expect(again.body.error.code).toBe('INVITE_INVALID');

    // Caregivers can't invite or remove others.
    expect((await invite(carer.auth, owner.householdId)).status).toBe(403);
    const removeOwner = await request(app)
      .delete(`/v1/households/${owner.householdId}/members/${owner.userId}`)
      .set(carer.auth);
    expect(removeOwner.status).toBe(403);
  });

  it('rejects expired and revoked invites the same way', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const carer = await signUp(app, 'carer@example.com');
    const expired = await invite(owner.auth, owner.householdId);
    await prisma.invitation.update({
      where: { id: expired.body.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const revoked = await invite(owner.auth, owner.householdId);
    expect(
      (await request(app).delete(`/v1/invitations/${revoked.body.id}`).set(owner.auth)).status,
    ).toBe(204);

    for (const token of [expired.body.token, revoked.body.token, 'x'.repeat(43), 'short']) {
      const res = await request(app).post('/v1/invitations/accept').set(carer.auth).send({ token });
      expect(res.status).toBe(410);
    }
    const pending = await request(app)
      .get(`/v1/households/${owner.householdId}/invitations`)
      .set(owner.auth);
    expect(pending.body).toEqual([]);
  });

  it('blocks a removed caregiver on their next request (acceptance 8)', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const carer = await signUp(app, 'carer@example.com');
    const created = await invite(owner.auth, owner.householdId);
    await request(app)
      .post('/v1/invitations/accept')
      .set(carer.auth)
      .send({ token: created.body.token });

    const remove = await request(app)
      .delete(`/v1/households/${owner.householdId}/members/${carer.userId}`)
      .set(owner.auth);
    expect(remove.status).toBe(204);
    const after = await request(app).get(`/v1/households/${owner.householdId}`).set(carer.auth);
    expect(after.status).toBe(404);

    // The owner can't be removed, even by themselves.
    const self = await request(app)
      .delete(`/v1/households/${owner.householdId}/members/${owner.userId}`)
      .set(owner.auth);
    expect(self.body.error.code).toBe('OWNER_REQUIRED');

    // A new invite brings them back.
    const again = await invite(owner.auth, owner.householdId);
    const rejoin = await request(app)
      .post('/v1/invitations/accept')
      .set(carer.auth)
      .send({ token: again.body.token });
    expect(rejoin.status).toBe(200);
  });

  it('lets a caregiver leave, and enforces the caregiver limit', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const carers = [];
    for (let i = 0; i < MAX_CAREGIVERS; i += 1) {
      const carer = await signUp(app, `carer${i}@example.com`);
      const created = await invite(owner.auth, owner.householdId);
      await request(app)
        .post('/v1/invitations/accept')
        .set(carer.auth)
        .send({ token: created.body.token });
      carers.push(carer);
    }
    const full = await invite(owner.auth, owner.householdId);
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe('CAREGIVER_LIMIT');

    const leave = await request(app)
      .delete(`/v1/households/${owner.householdId}/members/${carers[0].userId}`)
      .set(carers[0].auth);
    expect(leave.status).toBe(204);
    expect((await invite(owner.auth, owner.householdId)).status).toBe(201);
  });
});
