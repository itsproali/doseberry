import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

const { app, prisma } = createTestContext();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

const changes = (auth: Record<string, string>, householdId: string, cursor?: string) =>
  request(app)
    .get('/v1/sync/changes')
    .query({ householdId, ...(cursor ? { cursor } : {}) })
    .set(auth);

describe('sync changes', () => {
  it('starts with a reset, then returns what changed since the cursor', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const first = await changes(owner.auth, owner.householdId);
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ reset: true, pets: [] });

    const pet = await request(app)
      .post(`/v1/households/${owner.householdId}/pets`)
      .set(owner.auth)
      .send({ name: 'Milo', species: 'DOG' });
    const medication = await request(app)
      .post(`/v1/pets/${pet.body.id}/medications`)
      .set(owner.auth)
      .send({ name: 'Apoquel', instructions: 'One tablet', startDate: '2026-01-01' });
    const schedule = await request(app)
      .post(`/v1/medications/${medication.body.id}/schedules`)
      .set(owner.auth)
      .send({
        timezone: 'UTC',
        times: ['00:00'],
        recurrence: { kind: 'DAILY' },
        startDate: '2026-01-01',
      });
    await prisma.medicationSchedule.update({
      where: { id: schedule.body.id },
      data: { createdAt: new Date('2026-01-01T00:00:00Z') },
    });
    const today = new Date().toISOString().slice(0, 10);
    await request(app)
      .post('/v1/dose-events')
      .set(owner.auth)
      .set('Idempotency-Key', randomUUID())
      .send({
        scheduleId: schedule.body.id,
        scheduledForUtc: `${today}T00:00:00.000Z`,
        status: 'GIVEN',
      });

    const next = await changes(owner.auth, owner.householdId, first.body.cursor);
    expect(next.body.reset).toBe(false);
    expect(next.body.pets.map((p: { name: string }) => p.name)).toEqual(['Milo']);
    expect(next.body.medications[0].schedules).toHaveLength(1);
    expect(next.body.doseEvents).toHaveLength(1);
    expect(typeof next.body.cursor).toBe('string');
  });

  it('is household-scoped (acceptance 12)', async () => {
    const owner = await signUp(app, 'owner@example.com');
    const stranger = await signUp(app, 'stranger@example.com');
    expect((await changes(stranger.auth, owner.householdId)).status).toBe(404);
    expect((await changes(owner.auth, owner.householdId, '!!!')).status).toBe(400);
  });
});
