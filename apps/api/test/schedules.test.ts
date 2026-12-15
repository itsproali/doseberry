import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp } from './helpers';

const { app, prisma } = createTestContext();

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

const twiceDaily = {
  timezone: 'Asia/Dhaka',
  times: ['20:00', '08:00'],
  recurrence: { kind: 'DAILY' },
  startDate: '2026-01-01',
};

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
  const create = await request(app)
    .post(`/v1/medications/${medication.body.id}/schedules`)
    .set(owner.auth)
    .send(twiceDaily);
  return { owner, medication: medication.body, schedule: create.body, create };
}

describe('schedules', () => {
  it('stores local wall times plus an IANA timezone, household-scoped (acceptance 1)', async () => {
    const { owner, medication, create } = await setup();
    expect(create.status).toBe(201);
    expect(create.body).toMatchObject({
      householdId: owner.householdId,
      medicationId: medication.id,
      timezone: 'Asia/Dhaka',
      times: ['08:00', '20:00'],
      recurrence: { kind: 'DAILY' },
      startDate: '2026-01-01',
      endDate: null,
      active: true,
      version: 1,
      supersedesScheduleId: null,
    });
    const row = await prisma.medicationSchedule.findUniqueOrThrow({
      where: { id: create.body.id },
    });
    expect(row).toMatchObject({ localTimes: ['08:00', '20:00'], timezone: 'Asia/Dhaka' });
  });

  it('shows the next dose and its timezone (acceptance 2)', async () => {
    const { schedule } = await setup();
    const next = schedule.nextOccurrence;
    expect(next).toMatchObject({ localTime: expect.stringMatching(/^(08|20):00$/) });
    const dueAt = Date.parse(next.scheduledForUtc);
    expect(dueAt).toBeGreaterThanOrEqual(Date.now() - 5_000);
    expect(dueAt - Date.now()).toBeLessThanOrEqual(12 * 3_600_000);
  });

  it('travels with its medication, and supports weekdays and every-N-days', async () => {
    const { owner, medication } = await setup();
    const weekdays = await request(app)
      .post(`/v1/medications/${medication.id}/schedules`)
      .set(owner.auth)
      .send({ ...twiceDaily, recurrence: { kind: 'WEEKDAYS', weekdays: [5, 1, 3] } });
    expect(weekdays.body.recurrence).toEqual({ kind: 'WEEKDAYS', weekdays: [1, 3, 5] });

    const interval = await request(app)
      .post(`/v1/medications/${medication.id}/schedules`)
      .set(owner.auth)
      .send({ ...twiceDaily, recurrence: { kind: 'INTERVAL', everyNDays: 3 } });
    expect(interval.body.recurrence).toEqual({ kind: 'INTERVAL', everyNDays: 3 });

    const med = await request(app).get(`/v1/medications/${medication.id}`).set(owner.auth);
    expect(med.body.schedules).toHaveLength(3);
  });

  it('saves an edit as a new version and keeps the old one for history (acceptance 10)', async () => {
    const { owner, medication, schedule } = await setup();
    // A dose recorded against version 1 must not change when the schedule is edited.
    const dose = await prisma.doseEvent.create({
      data: {
        householdId: owner.householdId,
        medicationId: medication.id,
        scheduleId: schedule.id,
        status: 'GIVEN',
        scheduledForUtc: new Date('2026-06-01T02:00:00Z'),
        recordedByUserId: owner.userId,
        idempotencyKey: crypto.randomUUID(),
        requestHash: 'test',
      },
    });

    const patch = await request(app)
      .patch(`/v1/schedules/${schedule.id}`)
      .set(owner.auth)
      .send({ times: ['09:00'] });
    expect(patch.status).toBe(200);
    expect(patch.body).toMatchObject({
      version: 2,
      supersedesScheduleId: schedule.id,
      times: ['09:00'],
      timezone: 'Asia/Dhaka',
      active: true,
    });
    expect(patch.body.id).not.toBe(schedule.id);

    const old = await request(app).get(`/v1/schedules/${schedule.id}`).set(owner.auth);
    expect(old.body).toMatchObject({
      active: false,
      times: ['08:00', '20:00'],
      nextOccurrence: null,
      deactivatedAt: expect.any(String),
    });
    const after = await prisma.doseEvent.findUniqueOrThrow({ where: { id: dose.id } });
    expect(after).toEqual(dose);

    const list = await request(app)
      .get(`/v1/medications/${medication.id}/schedules`)
      .set(owner.auth);
    expect(list.body.map((s: { version: number }) => s.version)).toEqual([2]);
    const all = await request(app)
      .get(`/v1/medications/${medication.id}/schedules?includeInactive=true`)
      .set(owner.auth);
    expect(all.body.map((s: { version: number }) => s.version)).toEqual([2, 1]);

    // The retired version can't be edited again.
    const stale = await request(app)
      .patch(`/v1/schedules/${schedule.id}`)
      .set(owner.auth)
      .send({ times: ['10:00'] });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('INACTIVE');
  });

  it('treats an edit that changes nothing as a no-op', async () => {
    const { owner, schedule } = await setup();
    const patch = await request(app)
      .patch(`/v1/schedules/${schedule.id}`)
      .set(owner.auth)
      .send({ times: ['08:00', '20:00', '08:00'] });
    expect(patch.body).toMatchObject({ id: schedule.id, version: 1 });
  });

  it('turns a schedule off on delete without removing it', async () => {
    const { owner, medication, schedule } = await setup();
    const del = await request(app).delete(`/v1/schedules/${schedule.id}`).set(owner.auth);
    expect(del.status).toBe(204);
    const med = await request(app).get(`/v1/medications/${medication.id}`).set(owner.auth);
    expect(med.body.schedules).toEqual([]);
    expect(await prisma.medicationSchedule.count()).toBe(1);
  });

  it('clips the next dose to the medication’s end date', async () => {
    const { owner, medication, schedule } = await setup();
    await request(app)
      .patch(`/v1/medications/${medication.id}`)
      .set(owner.auth)
      .send({ endDate: '2026-01-02' });
    const res = await request(app).get(`/v1/schedules/${schedule.id}`).set(owner.auth);
    expect(res.body.nextOccurrence).toBeNull();
  });

  it('returns actionable validation errors (acceptance 12)', async () => {
    const { owner, medication } = await setup();
    const res = await request(app)
      .post(`/v1/medications/${medication.id}/schedules`)
      .set(owner.auth)
      .send({
        timezone: 'Mars/Olympus',
        times: [],
        recurrence: { kind: 'WEEKDAYS', weekdays: [] },
        startDate: '2026-01-01',
      });
    expect(res.status).toBe(400);
    const messages = res.body.error.details.map((d: { message: string }) => d.message);
    expect(messages).toEqual(
      expect.arrayContaining([
        'Unknown time zone',
        'Add at least one time',
        'Choose at least one day',
      ]),
    );
  });

  it('refuses schedules for an archived medication', async () => {
    const { owner, medication } = await setup();
    await request(app).delete(`/v1/medications/${medication.id}`).set(owner.auth);
    const res = await request(app)
      .post(`/v1/medications/${medication.id}/schedules`)
      .set(owner.auth)
      .send(twiceDaily);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ARCHIVED');
  });

  it('lets caregivers read schedules but not change them', async () => {
    const { owner, medication, schedule } = await setup();
    const carer = await signUp(app, 'carer@example.com');
    await prisma.householdMember.create({
      data: { householdId: owner.householdId, userId: carer.userId, role: 'CAREGIVER' },
    });
    expect((await request(app).get(`/v1/schedules/${schedule.id}`).set(carer.auth)).status).toBe(
      200,
    );
    for (const res of await Promise.all([
      request(app)
        .post(`/v1/medications/${medication.id}/schedules`)
        .set(carer.auth)
        .send(twiceDaily),
      request(app)
        .patch(`/v1/schedules/${schedule.id}`)
        .set(carer.auth)
        .send({ times: ['09:00'] }),
      request(app).delete(`/v1/schedules/${schedule.id}`).set(carer.auth),
    ])) {
      expect(res.status).toBe(403);
    }
  });

  it('denies cross-household access without revealing it exists (acceptance 12)', async () => {
    const { medication, schedule } = await setup();
    const stranger = await signUp(app, 'stranger@example.com');
    for (const res of [
      await request(app).get(`/v1/schedules/${schedule.id}`).set(stranger.auth),
      await request(app)
        .patch(`/v1/schedules/${schedule.id}`)
        .set(stranger.auth)
        .send({ times: ['09:00'] }),
      await request(app).delete(`/v1/schedules/${schedule.id}`).set(stranger.auth),
    ]) {
      expect(res.status).toBe(404);
      expect(res.body.error.message).toBe('Schedule not found');
    }
    const list = await request(app)
      .get(`/v1/medications/${medication.id}/schedules`)
      .set(stranger.auth);
    expect(list.status).toBe(404);
    expect(list.body.error.message).toBe('Medication not found');
  });
});
