import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

const { app, prisma } = createTestContext();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

/** Adds `userId` to a household as a caregiver (invitations arrive in M9). */
async function addCaregiver(householdId: string, userId: string) {
  await prisma.householdMember.create({ data: { householdId, userId, role: 'CAREGIVER' } });
}

describe('households', () => {
  it('creates an owned household for every new account', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const res = await request(app).get('/v1/households').set(owner.auth);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([{ id: owner.householdId, name: 'My household', role: 'OWNER' }]);

    const me = await request(app).get('/v1/me').set(owner.auth);
    expect(me.body.memberships).toEqual([
      { householdId: owner.householdId, householdName: 'My household', role: 'OWNER' },
    ]);
  });

  it('lists members with roles', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const carer = await signUp(app, 'carer@example.com');
    await addCaregiver(owner.householdId, carer.userId);

    const res = await request(app).get(`/v1/households/${owner.householdId}`).set(carer.auth);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: owner.householdId, role: 'CAREGIVER' });
    expect(res.body.members.map((m: { email: string; role: string }) => [m.email, m.role])).toEqual(
      [
        ['owner@example.com', 'OWNER'],
        ['carer@example.com', 'CAREGIVER'],
      ],
    );
  });

  it('lets only the owner rename, with an actionable validation error', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const carer = await signUp(app, 'carer@example.com');
    await addCaregiver(owner.householdId, carer.userId);
    const path = `/v1/households/${owner.householdId}`;

    const denied = await request(app).patch(path).set(carer.auth).send({ name: 'Mine now' });
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe('FORBIDDEN');

    const invalid = await request(app).patch(path).set(owner.auth).send({ name: '  ' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details[0]).toMatchObject({
      path: ['name'],
      message: 'Give your household a name',
    });

    const ok = await request(app).patch(path).set(owner.auth).send({ name: ' The Rahmans ' });
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ name: 'The Rahmans', role: 'OWNER' });
  });

  it('hides other households: 404 for strangers, revoked members and bad ids', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const stranger = await signUp(app, 'stranger@example.com');
    const path = `/v1/households/${owner.householdId}`;

    expect((await request(app).get(path).set(stranger.auth)).status).toBe(404);
    expect((await request(app).patch(path).set(stranger.auth).send({ name: 'x' })).status).toBe(
      404,
    );
    expect((await request(app).get('/v1/households/not-a-uuid').set(owner.auth)).status).toBe(404);

    await addCaregiver(owner.householdId, stranger.userId);
    await prisma.householdMember.update({
      where: { householdId_userId: { householdId: owner.householdId, userId: stranger.userId } },
      data: { status: 'REVOKED' },
    });
    expect((await request(app).get(path).set(stranger.auth)).status).toBe(404);
  });

  it('creates an additional household owned by the caller', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const res = await request(app).post('/v1/households').set(owner.auth).send({ name: 'Cabin' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Cabin', role: 'OWNER' });
    const list = await request(app).get('/v1/households').set(owner.auth);
    expect(list.body).toHaveLength(2);
  });

  it('requires authentication', async () => {
    expect((await request(app).get('/v1/households')).status).toBe(401);
  });
});
