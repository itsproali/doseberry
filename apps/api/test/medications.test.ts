import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

const { app, prisma } = createTestContext();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

const apoquel = {
  name: ' Apoquel ',
  strength: '16 mg',
  form: 'TABLET',
  instructions: 'One tablet twice a day with food.',
  notes: 'Hide it in cheese',
  startDate: '2026-12-01',
};

async function setup() {
  const owner = await signUp(app, 'owner@example.com');
  const pet = await request(app)
    .post(`/v1/households/${owner.householdId}/pets`)
    .set(owner.auth)
    .send({ name: 'Milo', species: 'DOG' });
  const create = await request(app)
    .post(`/v1/pets/${pet.body.id}/medications`)
    .set(owner.auth)
    .send(apoquel);
  return { owner, pet: pet.body, medication: create.body, create };
}

async function addCaregiver(householdId: string) {
  const carer = await signUp(app, 'carer@example.com');
  await prisma.householdMember.create({
    data: { householdId, userId: carer.userId, role: 'CAREGIVER' },
  });
  return carer;
}

describe('medications', () => {
  it('creates a household- and pet-scoped medication (acceptance 1)', async () => {
    const { owner, pet, create } = await setup();
    expect(create.status).toBe(201);
    expect(create.body).toMatchObject({
      householdId: owner.householdId,
      petId: pet.id,
      name: 'Apoquel',
      strength: '16 mg',
      form: 'TABLET',
      instructions: 'One tablet twice a day with food.',
      notes: 'Hide it in cheese',
      startDate: '2026-12-01',
      endDate: null,
      archivedAt: null,
      schedules: [],
    });
    const row = await prisma.medication.findUniqueOrThrow({ where: { id: create.body.id } });
    expect(row.householdId).toBe(owner.householdId);
  });

  it('lists, reads and updates; null clears optional fields', async () => {
    const { owner, pet, medication } = await setup();
    const list = await request(app).get(`/v1/pets/${pet.id}/medications`).set(owner.auth);
    expect(list.body.map((m: { name: string }) => m.name)).toEqual(['Apoquel']);

    const patch = await request(app)
      .patch(`/v1/medications/${medication.id}`)
      .set(owner.auth)
      .send({ strength: null, form: null, notes: null, endDate: '2026-12-31' });
    expect(patch.status).toBe(200);
    expect(patch.body).toMatchObject({
      strength: null,
      form: null,
      notes: null,
      endDate: '2026-12-31',
      name: 'Apoquel',
    });
    const get = await request(app).get(`/v1/medications/${medication.id}`).set(owner.auth);
    expect(get.body.endDate).toBe('2026-12-31');
  });

  it('requires vet instructions and returns actionable errors (acceptance 12)', async () => {
    const { owner, pet, medication } = await setup();
    const res = await request(app)
      .post(`/v1/pets/${pet.id}/medications`)
      .set(owner.auth)
      .send({ name: '', instructions: ' ', form: 'POTION', startDate: 'soon' });
    expect(res.status).toBe(400);
    const byField = Object.fromEntries(
      res.body.error.details.map((d: { path: string[]; message: string }) => [
        d.path[0],
        d.message,
      ]),
    );
    expect(byField.name).toBe('Enter the medication’s name');
    expect(byField.instructions).toBe('Copy the instructions from your vet’s label');
    expect(byField.form).toBe('Choose a form');
    expect(byField.startDate).toBe('Use a valid date');

    // A PATCH that only moves the end date still has to stay after the stored start date.
    const backwards = await request(app)
      .patch(`/v1/medications/${medication.id}`)
      .set(owner.auth)
      .send({ endDate: '2026-11-01' });
    expect(backwards.status).toBe(400);
    expect(backwards.body.error.details[0].path).toEqual(['endDate']);
  });

  it('archives instead of deleting, hides archived ones by default, and restores', async () => {
    const { owner, pet, medication } = await setup();
    const del = await request(app).delete(`/v1/medications/${medication.id}`).set(owner.auth);
    expect(del.status).toBe(204);

    const list = `/v1/pets/${pet.id}/medications`;
    expect((await request(app).get(list).set(owner.auth)).body).toEqual([]);
    const all = await request(app).get(`${list}?includeArchived=true`).set(owner.auth);
    expect(all.body[0].archivedAt).toEqual(expect.any(String));
    expect(await prisma.medication.count()).toBe(1);

    const restored = await request(app)
      .post(`/v1/medications/${medication.id}/restore`)
      .set(owner.auth);
    expect(restored.body.archivedAt).toBeNull();
  });

  it('refuses new medications for an archived pet', async () => {
    const { owner, pet } = await setup();
    await request(app).delete(`/v1/pets/${pet.id}`).set(owner.auth);
    const res = await request(app)
      .post(`/v1/pets/${pet.id}/medications`)
      .set(owner.auth)
      .send(apoquel);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ARCHIVED');
  });

  it('lets caregivers read instructions but not change medications', async () => {
    const { owner, pet, medication } = await setup();
    const carer = await addCaregiver(owner.householdId);

    const get = await request(app).get(`/v1/medications/${medication.id}`).set(carer.auth);
    expect(get.body.instructions).toBe(apoquel.instructions);
    const list = await request(app).get(`/v1/pets/${pet.id}/medications`).set(carer.auth);
    expect(list.body).toHaveLength(1);

    for (const res of await Promise.all([
      request(app).post(`/v1/pets/${pet.id}/medications`).set(carer.auth).send(apoquel),
      request(app).patch(`/v1/medications/${medication.id}`).set(carer.auth).send({ name: 'x' }),
      request(app).delete(`/v1/medications/${medication.id}`).set(carer.auth),
    ])) {
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
  });

  it('denies cross-household access without revealing it exists (acceptance 12)', async () => {
    const { pet, medication } = await setup();
    const stranger = await signUp(app, 'stranger@example.com');
    const missing = await request(app)
      .get(`/v1/medications/${crypto.randomUUID()}`)
      .set(stranger.auth);

    for (const res of [
      await request(app).get(`/v1/medications/${medication.id}`).set(stranger.auth),
      await request(app)
        .patch(`/v1/medications/${medication.id}`)
        .set(stranger.auth)
        .send({ name: 'x' }),
      await request(app).delete(`/v1/medications/${medication.id}`).set(stranger.auth),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe(missing.body.error.message);
    }
    for (const res of [
      await request(app).get(`/v1/pets/${pet.id}/medications`).set(stranger.auth),
      await request(app).post(`/v1/pets/${pet.id}/medications`).set(stranger.auth).send(apoquel),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('Pet not found');
    }
  });
});
