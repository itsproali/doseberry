import { randomUUID } from 'node:crypto';

import { DELETED_ACCOUNT_LABEL, EXPORT_FORMAT, occurrenceKey } from '@doseberry/shared';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestContext, resetDatabase, signUp, TEST_PASSWORD } from './helpers';

const NOW = new Date('2026-06-01T05:00:00.000Z');
const MORNING = '2026-06-01T02:00:00.000Z'; // 08:00 Dhaka
const { app, prisma } = createTestContext({}, { now: () => NOW });

beforeEach(() => resetDatabase(prisma));
afterAll(() => prisma.$disconnect());

/** An owner with a pet, medication and schedule, and a caregiver who logged the morning dose. */
async function setup() {
  const owner = await signUp(app, 'owner@example.com');
  const pet = await request(app)
    .post(`/v1/households/${owner.householdId}/pets`)
    .set(owner.auth)
    .send({ name: 'Milo', species: 'DOG', notes: 'Shy at the vet' });
  const medication = await request(app)
    .post(`/v1/pets/${pet.body.id}/medications`)
    .set(owner.auth)
    .send({ name: 'Apoquel', instructions: 'One tablet with food', startDate: '2026-01-01' });
  const schedule = await request(app)
    .post(`/v1/medications/${medication.body.id}/schedules`)
    .set(owner.auth)
    .send({
      timezone: 'Asia/Dhaka',
      times: ['08:00'],
      recurrence: { kind: 'DAILY' },
      startDate: '2026-01-01',
    });
  await prisma.medicationSchedule.update({
    where: { id: schedule.body.id },
    data: { createdAt: new Date('2026-01-01T00:00:00Z') },
  });
  const carer = await signUp(app, 'carer@example.com');
  await prisma.householdMember.create({
    data: { householdId: owner.householdId, userId: carer.userId, role: 'CAREGIVER' },
  });
  const event = await request(app)
    .post('/v1/dose-events')
    .set(carer.auth)
    .set('Idempotency-Key', randomUUID())
    .send({ scheduleId: schedule.body.id, scheduledForUtc: MORNING, status: 'GIVEN' });
  expect(event.status).toBe(201);
  return { owner, carer, petId: pet.body.id as string, scheduleId: schedule.body.id as string };
}

const deleteMe = (auth: Record<string, string>, password = TEST_PASSWORD) =>
  request(app).delete('/v1/me').set(auth).send({ password });

describe('data export (acceptance 13)', () => {
  it('exports the account and its households, without naming other members', async () => {
    const { carer, owner, petId } = await setup();
    const res = await request(app).get('/v1/me/export').set(owner.auth);
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({
      format: EXPORT_FORMAT,
      account: { email: 'owner@example.com', emailVerifiedAt: null },
    });
    const [household] = res.body.households;
    expect(household).toMatchObject({ id: owner.householdId, role: 'OWNER' });
    expect(household.pets).toEqual([
      expect.objectContaining({ id: petId, name: 'Milo', notes: 'Shy at the vet' }),
    ]);
    expect(household.medications[0]).toMatchObject({ name: 'Apoquel', startDate: '2026-01-01' });
    expect(household.schedules[0]).toMatchObject({ localTimes: ['08:00'], active: true });
    expect(household.doseEvents).toEqual([
      expect.objectContaining({ status: 'GIVEN', recordedByYou: false }),
    ]);
    expect(JSON.stringify(res.body)).not.toContain('carer@example.com');

    const carerExport = await request(app).get('/v1/me/export').set(carer.auth);
    expect(carerExport.body.households).toHaveLength(2);
    const shared = carerExport.body.households.find(
      (h: { id: string }) => h.id === owner.householdId,
    );
    expect(shared.role).toBe('CAREGIVER');
    expect(shared.doseEvents[0].recordedByYou).toBe(true);
  });

  it('needs a signed-in user', async () => {
    expect((await request(app).get('/v1/me/export')).status).toBe(401);
  });
});

describe('account deletion (acceptance 13)', () => {
  it('needs the password', async () => {
    const { owner } = await setup();
    const wrong = await deleteMe(owner.auth, 'not my password');
    expect(wrong.status).toBe(403);
    expect(wrong.body.error.code).toBe('PASSWORD_INCORRECT');
    expect((await request(app).delete('/v1/me').set(owner.auth).send({})).status).toBe(400);
    expect((await request(app).get('/v1/me').set(owner.auth)).status).toBe(200);
  });

  it('deletes owned households with everything in them, for every member', async () => {
    const { owner, carer } = await setup();
    expect((await deleteMe(owner.auth)).status).toBe(204);

    for (const count of await Promise.all([
      prisma.household.count({ where: { id: owner.householdId } }),
      prisma.pet.count(),
      prisma.medication.count(),
      prisma.medicationSchedule.count(),
      prisma.doseEvent.count(),
      prisma.session.count({ where: { userId: owner.userId } }),
    ])) {
      expect(count).toBe(0);
    }
    const user = await prisma.user.findUniqueOrThrow({ where: { id: owner.userId } });
    expect(user.email).not.toContain('owner@example.com');
    expect(user.passwordHash).toBeNull();
    expect(user.deletedAt).toEqual(NOW);

    // Signed out everywhere; the caregiver lost the shared household but keeps their own.
    expect((await request(app).get('/v1/me').set(owner.auth)).status).toBe(401);
    const carerHouseholds = await request(app).get('/v1/households').set(carer.auth);
    expect(carerHouseholds.body.map((h: { role: string }) => h.role)).toEqual(['OWNER']);
    expect(
      (await request(app).get(`/v1/households/${owner.householdId}`).set(carer.auth)).status,
    ).toBe(404);

    // The address is free to sign up again.
    expect((await signUp(app, 'owner@example.com')).userId).not.toBe(owner.userId);
  });

  it('keeps doses a caregiver logged in someone else’s household, as “Deleted account”', async () => {
    const { owner, carer, scheduleId } = await setup();
    expect((await deleteMe(carer.auth)).status).toBe(204);
    const dose = await request(app)
      .get(`/v1/doses/${occurrenceKey(scheduleId, MORNING)}`)
      .set(owner.auth);
    expect(dose.status).toBe(200);
    expect(dose.body.event.recordedBy.email).toBe(DELETED_ACCOUNT_LABEL);
    const household = await request(app).get(`/v1/households/${owner.householdId}`).set(owner.auth);
    expect(household.body.members).toHaveLength(1);
    const login = await request(app)
      .post('/v1/auth/login')
      .send({ email: 'carer@example.com', password: TEST_PASSWORD });
    expect(login.status).toBe(401);
  });
});
