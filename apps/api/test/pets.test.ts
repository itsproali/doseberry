import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

const { app, prisma } = createTestContext();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

const milo = {
  name: ' Milo ',
  species: 'DOG',
  birthDate: '2021-04-02',
  notes: 'Takes pills in cheese',
};

async function setup() {
  const owner = await signUp(app, 'owner@example.com');
  const create = await request(app)
    .post(`/v1/households/${owner.householdId}/pets`)
    .set(owner.auth)
    .send(milo);
  return { owner, pet: create.body, create };
}

describe('pets', () => {
  it('creates a household-scoped pet (acceptance 1)', async () => {
    const { owner, create } = await setup();
    expect(create.status).toBe(201);
    expect(create.body).toMatchObject({
      householdId: owner.householdId,
      name: 'Milo',
      species: 'DOG',
      birthDate: '2021-04-02',
      notes: 'Takes pills in cheese',
      archivedAt: null,
    });
    const row = await prisma.pet.findUniqueOrThrow({ where: { id: create.body.id } });
    expect(row.householdId).toBe(owner.householdId);
  });

  it('lists, reads and updates; null clears optional fields', async () => {
    const { owner, pet } = await setup();
    const list = await request(app).get(`/v1/households/${owner.householdId}/pets`).set(owner.auth);
    expect(list.body.map((p: { name: string }) => p.name)).toEqual(['Milo']);

    const patch = await request(app)
      .patch(`/v1/pets/${pet.id}`)
      .set(owner.auth)
      .send({ name: 'Milo Jr', birthDate: null, notes: null });
    expect(patch.status).toBe(200);
    expect(patch.body).toMatchObject({
      name: 'Milo Jr',
      birthDate: null,
      notes: null,
      species: 'DOG',
    });

    const get = await request(app).get(`/v1/pets/${pet.id}`).set(owner.auth);
    expect(get.body.name).toBe('Milo Jr');
  });

  it('returns actionable validation errors (acceptance 12)', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const res = await request(app)
      .post(`/v1/households/${owner.householdId}/pets`)
      .set(owner.auth)
      .send({ name: '', species: 'DRAGON', birthDate: '2999-01-01' });
    expect(res.status).toBe(400);
    const byField = Object.fromEntries(
      res.body.error.details.map((d: { path: string[]; message: string }) => [
        d.path[0],
        d.message,
      ]),
    );
    expect(byField.name).toBe('Enter your pet’s name');
    expect(byField.birthDate).toBe('Birth date can’t be in the future');
    expect(byField.species).toBeDefined();

    const empty = await request(app)
      .patch(`/v1/pets/${crypto.randomUUID()}`)
      .set(owner.auth)
      .send({});
    expect(empty.status).toBe(400);
  });

  it('archives instead of deleting, hides archived pets by default, and restores', async () => {
    const { owner, pet } = await setup();
    expect((await request(app).delete(`/v1/pets/${pet.id}`).set(owner.auth)).status).toBe(204);

    const list = `/v1/households/${owner.householdId}/pets`;
    expect((await request(app).get(list).set(owner.auth)).body).toEqual([]);
    const all = await request(app).get(`${list}?includeArchived=true`).set(owner.auth);
    expect(all.body[0].archivedAt).toEqual(expect.any(String));
    expect(await prisma.pet.count()).toBe(1);

    const restored = await request(app).post(`/v1/pets/${pet.id}/restore`).set(owner.auth);
    expect(restored.body.archivedAt).toBeNull();
  });

  it('lets caregivers view but not change pets', async () => {
    const { owner, pet } = await setup();
    const carer = await signUp(app, 'carer@example.com');
    await prisma.householdMember.create({
      data: { householdId: owner.householdId, userId: carer.userId, role: 'CAREGIVER' },
    });

    expect((await request(app).get(`/v1/pets/${pet.id}`).set(carer.auth)).status).toBe(200);
    const list = await request(app).get(`/v1/households/${owner.householdId}/pets`).set(carer.auth);
    expect(list.body).toHaveLength(1);

    const writes = [
      request(app).post(`/v1/households/${owner.householdId}/pets`).set(carer.auth).send(milo),
      request(app).patch(`/v1/pets/${pet.id}`).set(carer.auth).send({ name: 'Nope' }),
      request(app).delete(`/v1/pets/${pet.id}`).set(carer.auth),
    ];
    for (const res of await Promise.all(writes)) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('denies cross-household access without revealing the pet exists (acceptance 12)', async () => {
    const { owner, pet } = await setup();
    const stranger = await signUp(app, 'stranger@example.com');
    const missing = await request(app).get(`/v1/pets/${crypto.randomUUID()}`).set(stranger.auth);

    for (const res of [
      await request(app).get(`/v1/pets/${pet.id}`).set(stranger.auth),
      await request(app).patch(`/v1/pets/${pet.id}`).set(stranger.auth).send({ name: 'x' }),
      await request(app).delete(`/v1/pets/${pet.id}`).set(stranger.auth),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe(missing.body.error.message);
    }
    const list = await request(app)
      .get(`/v1/households/${owner.householdId}/pets`)
      .set(stranger.auth);
    expect(list.status).toBe(404);
    const create = await request(app)
      .post(`/v1/households/${owner.householdId}/pets`)
      .set(stranger.auth)
      .send(milo);
    expect(create.status).toBe(404);
  });
});
