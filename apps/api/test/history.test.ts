import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

// 11:00 in Dhaka on 3 June 2026; the schedule started on 1 June at 08:00 and 20:00.
const NOW = new Date('2026-06-03T05:00:00.000Z');
const { app, prisma } = createTestContext({}, { now: () => NOW });

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

async function setup() {
  const owner = await signUp(app, 'owner@example.com');
  const pet = await request(app)
    .post(`/v1/households/${owner.householdId}/pets`)
    .set(owner.auth)
    .send({ name: 'Milo', species: 'DOG' });
  const medication = await request(app)
    .post(`/v1/pets/${pet.body.id}/medications`)
    .set(owner.auth)
    .send({ name: 'Apoquel', instructions: 'One tablet', startDate: '2026-06-01' });
  const schedule = await request(app)
    .post(`/v1/medications/${medication.body.id}/schedules`)
    .set(owner.auth)
    .send({
      timezone: 'Asia/Dhaka',
      times: ['08:00', '20:00'],
      recurrence: { kind: 'DAILY' },
      startDate: '2026-06-01',
    });
  await prisma.medicationSchedule.update({
    where: { id: schedule.body.id },
    data: { createdAt: new Date('2026-05-31T00:00:00Z') },
  });
  return { owner, pet: pet.body, medication: medication.body, scheduleId: schedule.body.id };
}

const record = (auth: Record<string, string>, scheduleId: string, at: string, status: string) =>
  request(app)
    .post('/v1/dose-events')
    .set(auth)
    .set('Idempotency-Key', randomUUID())
    .send({ scheduleId, scheduledForUtc: at, status });

type Item = { scheduledForUtc: string; event: { status: string } | null };
const summary = (items: Item[]) =>
  items.map((i) => [i.scheduledForUtc.slice(5, 16), i.event?.status ?? 'MISSED']);

describe('dose history', () => {
  it('mixes reports with inferred missed doses, newest first (acceptance 11)', async () => {
    const { owner, pet, scheduleId } = await setup();
    await record(owner.auth, scheduleId, '2026-06-03T02:00:00.000Z', 'GIVEN');
    await record(owner.auth, scheduleId, '2026-06-02T14:00:00.000Z', 'SKIPPED');

    const res = await request(app).get(`/v1/pets/${pet.id}/doses`).set(owner.auth);
    expect(res.status).toBe(200);
    expect(summary(res.body.items)).toEqual([
      ['06-03T02:00', 'GIVEN'],
      ['06-02T14:00', 'SKIPPED'],
      ['06-02T02:00', 'MISSED'],
      ['06-01T14:00', 'MISSED'],
      ['06-01T02:00', 'MISSED'],
    ]);
    expect(res.body.nextCursor).toBeNull();
    // Inferred, never stored.
    expect(await prisma.doseEvent.count()).toBe(2);
  });

  it('pages with an opaque cursor and no gaps or repeats', async () => {
    const { owner, scheduleId } = await setup();
    await record(owner.auth, scheduleId, '2026-06-03T02:00:00.000Z', 'GIVEN');
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const res = await request(app)
        .get(`/v1/households/${owner.householdId}/history`)
        .query({ limit: 2, ...(cursor ? { cursor } : {}) })
        .set(owner.auth);
      expect(res.status).toBe(200);
      expect(res.body.items.length).toBeLessThanOrEqual(2);
      seen.push(...res.body.items.map((i: { key: string }) => i.key));
      cursor = res.body.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
  });

  it('keeps archived medications readable and hides other households', async () => {
    const { owner, pet, medication, scheduleId } = await setup();
    await record(owner.auth, scheduleId, '2026-06-03T02:00:00.000Z', 'GIVEN');
    await prisma.medication.update({
      where: { id: medication.id },
      data: { archivedAt: new Date('2026-06-02T00:00:00Z') },
    });
    const res = await request(app).get(`/v1/pets/${pet.id}/doses`).set(owner.auth);
    // Missed doses stop at the archive; the report stays.
    expect(summary(res.body.items)).toEqual([
      ['06-03T02:00', 'GIVEN'],
      ['06-01T14:00', 'MISSED'],
      ['06-01T02:00', 'MISSED'],
    ]);

    const stranger = await signUp(app, 'stranger@example.com');
    expect((await request(app).get(`/v1/pets/${pet.id}/doses`).set(stranger.auth)).status).toBe(
      404,
    );
    const bad = await request(app)
      .get(`/v1/pets/${pet.id}/doses`)
      .query({ cursor: 'garbage' })
      .set(owner.auth);
    expect(bad.status).toBe(400);
  });
});
