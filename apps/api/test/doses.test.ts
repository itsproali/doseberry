import { randomUUID } from 'node:crypto';

import { doseDisplayStatus, occurrenceKey } from '@doseberry/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

// 11:00 in Dhaka (UTC+6) on 1 June 2026. Doses are due at 08:00 and 20:00 local time.
const NOW = new Date('2026-06-01T05:00:00.000Z');
const { app, prisma } = createTestContext({}, { now: () => NOW });

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

const MORNING = '2026-06-01T02:00:00.000Z'; // 08:00 Dhaka
const EVENING = '2026-06-01T14:00:00.000Z'; // 20:00 Dhaka
const DHAKA_DAY = { from: '2026-05-31T18:00:00.000Z', to: '2026-06-01T18:00:00.000Z' };

async function setup() {
  const owner = await signUp(app, 'owner@example.com');
  const pet = await request(app)
    .post(`/v1/households/${owner.householdId}/pets`)
    .set(owner.auth)
    .send({ name: 'Milo', species: 'DOG' });
  const medication = await request(app)
    .post(`/v1/pets/${pet.body.id}/medications`)
    .set(owner.auth)
    .send({ name: 'Apoquel', instructions: 'One tablet with food', startDate: '2026-01-01' });
  const schedule = await request(app)
    .post(`/v1/medications/${medication.body.id}/schedules`)
    .set(owner.auth)
    .send({
      timezone: 'Asia/Dhaka',
      times: ['08:00', '20:00'],
      recurrence: { kind: 'DAILY' },
      startDate: '2026-01-01',
    });
  // The schedule has been in use since January.
  await prisma.medicationSchedule.update({
    where: { id: schedule.body.id },
    data: { createdAt: new Date('2026-01-01T00:00:00Z') },
  });
  return { owner, pet: pet.body, medication: medication.body, scheduleId: schedule.body.id };
}

const record = (auth: Record<string, string>, body: object, key: string | null = randomUUID()) => {
  const req = request(app).post('/v1/dose-events').set(auth);
  if (key) req.set('Idempotency-Key', key);
  return req.send(body);
};

const window = (auth: Record<string, string>, householdId: string, range = DHAKA_DAY) =>
  request(app).get(`/v1/households/${householdId}/doses`).query(range).set(auth);

async function addCaregiver(householdId: string, email: string) {
  const carer = await signUp(app, email);
  await prisma.householdMember.create({
    data: { householdId, userId: carer.userId, role: 'CAREGIVER' },
  });
  return carer;
}

describe('due doses', () => {
  it('lists the day’s doses with names; overdue is inferred, never stored (acceptance 11)', async () => {
    const { owner, scheduleId, pet, medication } = await setup();
    const res = await window(owner.auth, owner.householdId);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).toEqual({
      key: occurrenceKey(scheduleId, MORNING),
      scheduleId,
      medicationId: medication.id,
      medicationName: 'Apoquel',
      petId: pet.id,
      petName: 'Milo',
      petSpecies: 'DOG',
      localDate: '2026-06-01',
      localTime: '08:00',
      timezone: 'Asia/Dhaka',
      scheduledForUtc: MORNING,
      event: null,
    });
    expect(res.body.map((d: never) => doseDisplayStatus(d, NOW))).toEqual(['overdue', 'upcoming']);
    expect(await prisma.doseEvent.count()).toBe(0);
  });

  it('leaves out archived medications and caps the window', async () => {
    const { owner, medication } = await setup();
    await request(app).delete(`/v1/medications/${medication.id}`).set(owner.auth);
    expect((await window(owner.auth, owner.householdId)).body).toEqual([]);

    const tooLong = await window(owner.auth, owner.householdId, {
      from: '2026-06-01T00:00:00.000Z',
      to: '2026-07-01T00:00:00.000Z',
    });
    expect(tooLong.status).toBe(400);
  });

  it('doesn’t show doses from before a schedule was set up', async () => {
    const { owner, scheduleId } = await setup();
    await prisma.medicationSchedule.update({
      where: { id: scheduleId },
      data: { createdAt: new Date('2026-06-01T04:00:00Z') },
    });
    const res = await window(owner.auth, owner.householdId);
    expect(res.body.map((d: { localTime: string }) => d.localTime)).toEqual(['20:00']);
  });

  it('hides other households’ doses (acceptance 12)', async () => {
    const { owner, scheduleId } = await setup();
    const stranger = await signUp(app, 'stranger@example.com');
    expect((await window(stranger.auth, owner.householdId)).status).toBe(404);
    const key = occurrenceKey(scheduleId, MORNING);
    expect((await request(app).get(`/v1/doses/${key}`).set(stranger.auth)).status).toBe(404);
    expect((await request(app).get('/v1/doses/not-a-key').set(owner.auth)).status).toBe(404);
  });
});

describe('recording doses', () => {
  it('records given with actor and time, and shows it on the dose (acceptance 5)', async () => {
    const { owner, scheduleId, medication } = await setup();
    const res = await record(owner.auth, { scheduleId, scheduledForUtc: MORNING, status: 'GIVEN' });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      householdId: owner.householdId,
      medicationId: medication.id,
      scheduleId,
      occurrenceKey: occurrenceKey(scheduleId, MORNING),
      status: 'GIVEN',
      scheduledForUtc: MORNING,
      recordedAtUtc: NOW.toISOString(),
      recordedBy: { id: owner.userId, email: 'owner@example.com' },
      note: null,
      supersedesEventId: null,
    });

    const dose = await request(app)
      .get(`/v1/doses/${occurrenceKey(scheduleId, MORNING)}`)
      .set(owner.auth);
    expect(dose.status).toBe(200);
    expect(dose.body).toMatchObject({
      event: { id: res.body.id, status: 'GIVEN' },
      history: [{ id: res.body.id }],
      medication: { instructions: 'One tablet with food' },
      scheduleActive: true,
    });
    const day = await window(owner.auth, owner.householdId);
    expect(day.body.map((d: never) => doseDisplayStatus(d, NOW))).toEqual(['given', 'upcoming']);
  });

  it('replays the same key to one event and rejects a changed payload (acceptance 6)', async () => {
    const { owner, scheduleId } = await setup();
    const key = randomUUID();
    const body = { scheduleId, scheduledForUtc: MORNING, status: 'GIVEN' };
    const first = await record(owner.auth, body, key);
    const again = await record(owner.auth, body, key);
    expect(again.status).toBe(200);
    expect(again.headers['idempotent-replayed']).toBe('true');
    expect(again.body).toEqual(first.body);

    const changed = await record(owner.auth, { ...body, status: 'SKIPPED' }, key);
    expect(changed.status).toBe(409);
    expect(changed.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await prisma.doseEvent.count()).toBe(1);
  });

  it('dedupes concurrent retries of the same request', async () => {
    const { owner, scheduleId } = await setup();
    const key = randomUUID();
    const body = { scheduleId, scheduledForUtc: MORNING, status: 'GIVEN' };
    const results = await Promise.all([1, 2, 3].map(() => record(owner.auth, body, key)));
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    expect(await prisma.doseEvent.count()).toBe(1);
  });

  it('requires an Idempotency-Key', async () => {
    const { owner, scheduleId } = await setup();
    const res = await record(
      owner.auth,
      { scheduleId, scheduledForUtc: MORNING, status: 'GIVEN' },
      null,
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
  });

  it('refuses a second report for the same dose, even when two arrive at once', async () => {
    const { owner, scheduleId } = await setup();
    const carer = await addCaregiver(owner.householdId, 'carer@example.com');
    const body = { scheduleId, scheduledForUtc: MORNING };
    const [a, b] = await Promise.all([
      record(owner.auth, { ...body, status: 'GIVEN' }),
      record(carer.auth, { ...body, status: 'SKIPPED' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    const loser = a.status === 409 ? a : b;
    expect(loser.body.error.code).toBe('ALREADY_RECORDED');
    expect(loser.body.error.details.id).toBe((a.status === 201 ? a : b).body.id);
    expect(await prisma.doseEvent.count()).toBe(1);
  });

  it('only accepts times the schedule actually has', async () => {
    const { owner, scheduleId } = await setup();
    const offSchedule = await record(owner.auth, {
      scheduleId,
      scheduledForUtc: '2026-06-01T02:30:00.000Z',
      status: 'GIVEN',
    });
    expect(offSchedule.status).toBe(422);
    expect(offSchedule.body.error.code).toBe('NOT_SCHEDULED');

    const nextWeek = await record(owner.auth, {
      scheduleId,
      scheduledForUtc: '2026-06-08T02:00:00.000Z',
      status: 'GIVEN',
    });
    expect(nextWeek.status).toBe(422);
    expect(nextWeek.body.error.code).toBe('TOO_EARLY');
  });

  it('lets caregivers log doses; strangers can’t (acceptance 7, 12)', async () => {
    const { owner, scheduleId } = await setup();
    const carer = await addCaregiver(owner.householdId, 'carer@example.com');
    const stranger = await signUp(app, 'stranger@example.com');
    const body = { scheduleId, scheduledForUtc: MORNING, status: 'GIVEN' };
    expect((await record(stranger.auth, body)).status).toBe(404);
    const res = await record(carer.auth, body);
    expect(res.status).toBe(201);
    expect(res.body.recordedBy.email).toBe('carer@example.com');
  });

  it('refuses doses for an archived medication', async () => {
    const { owner, scheduleId, medication } = await setup();
    await request(app).delete(`/v1/medications/${medication.id}`).set(owner.auth);
    const res = await record(owner.auth, { scheduleId, scheduledForUtc: MORNING, status: 'GIVEN' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ARCHIVED');
  });
});

describe('corrections', () => {
  it('append a new event and keep the original (PRD §8)', async () => {
    const { owner, scheduleId } = await setup();
    const carer = await addCaregiver(owner.householdId, 'carer@example.com');
    const original = await record(owner.auth, {
      scheduleId,
      scheduledForUtc: MORNING,
      status: 'GIVEN',
    });

    const key = randomUUID();
    const correct = () =>
      request(app)
        .post(`/v1/dose-events/${original.body.id}/corrections`)
        .set(carer.auth)
        .set('Idempotency-Key', key)
        .send({ status: 'SKIPPED', note: 'Spat it out' });
    const res = await correct();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      status: 'SKIPPED',
      note: 'Spat it out',
      supersedesEventId: original.body.id,
      scheduledForUtc: MORNING,
      recordedBy: { email: 'carer@example.com' },
    });
    expect((await correct()).body.id).toBe(res.body.id);

    const dose = await request(app)
      .get(`/v1/doses/${occurrenceKey(scheduleId, MORNING)}`)
      .set(owner.auth);
    expect(dose.body.event.id).toBe(res.body.id);
    expect(dose.body.history.map((e: { status: string }) => e.status)).toEqual([
      'GIVEN',
      'SKIPPED',
    ]);
    const stored = await prisma.doseEvent.findUniqueOrThrow({ where: { id: original.body.id } });
    expect(stored.status).toBe('GIVEN');
  });

  it('must correct the latest event', async () => {
    const { owner, scheduleId } = await setup();
    const original = await record(owner.auth, {
      scheduleId,
      scheduledForUtc: MORNING,
      status: 'GIVEN',
    });
    const correct = (status: string) =>
      request(app)
        .post(`/v1/dose-events/${original.body.id}/corrections`)
        .set(owner.auth)
        .set('Idempotency-Key', randomUUID())
        .send({ status });
    const first = await correct('SKIPPED');
    const stale = await correct('GIVEN');
    expect(stale.status).toBe(409);
    expect(stale.body.error).toMatchObject({ code: 'SUPERSEDED', details: { id: first.body.id } });

    const stranger = await signUp(app, 'stranger@example.com');
    const hidden = await request(app)
      .post(`/v1/dose-events/${first.body.id}/corrections`)
      .set(stranger.auth)
      .set('Idempotency-Key', randomUUID())
      .send({ status: 'GIVEN' });
    expect(hidden.status).toBe(404);
  });
});

describe('schedule edits', () => {
  it('keep logged doses and don’t duplicate the day’s doses (acceptance 10)', async () => {
    const { owner, scheduleId } = await setup();
    const given = await record(owner.auth, {
      scheduleId,
      scheduledForUtc: MORNING,
      status: 'GIVEN',
    });
    const patch = await request(app)
      .patch(`/v1/schedules/${scheduleId}`)
      .set(owner.auth)
      .send({ times: ['09:00', '21:00'] });
    // Pin the edit to "now" (11:00 Dhaka) rather than the real clock.
    await prisma.medicationSchedule.update({
      where: { id: scheduleId },
      data: { deactivatedAt: NOW },
    });
    await prisma.medicationSchedule.update({
      where: { id: patch.body.id },
      data: { createdAt: NOW },
    });

    const day = await window(owner.auth, owner.householdId);
    expect(
      day.body.map((d: { localTime: string; scheduleId: string; event: unknown }) => [
        d.localTime,
        d.scheduleId === scheduleId ? 'v1' : 'v2',
        d.event ? 'logged' : null,
      ]),
    ).toEqual([
      ['08:00', 'v1', 'logged'],
      ['21:00', 'v2', null],
    ]);

    const old = await request(app)
      .get(`/v1/doses/${occurrenceKey(scheduleId, MORNING)}`)
      .set(owner.auth);
    expect(old.body).toMatchObject({ event: { id: given.body.id }, scheduleActive: false });

    // The old version's evening dose is no longer scheduled.
    const stale = await request(app)
      .get(`/v1/doses/${occurrenceKey(scheduleId, EVENING)}`)
      .set(owner.auth);
    expect(stale.status).toBe(404);
    expect(stale.body.error.code).toBe('NOT_SCHEDULED');
  });
});
