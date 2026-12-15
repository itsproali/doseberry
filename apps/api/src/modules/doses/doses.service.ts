import { createHash } from 'node:crypto';

import {
  DOSE_ERROR_CODES,
  EARLY_LOG_LIMIT_HOURS,
  MEDICATION_ERROR_CODES,
  type DoseDetail,
  type DoseEvent,
  type DoseItem,
  correctDoseEventSchema,
  dosesWindowSchema,
  doseHistoryQuerySchema,
  type DoseHistoryPage,
  OVERDUE_GRACE_MINUTES,
  idempotencyKeySchema,
  localDateIn,
  localTimeIn,
  occurrenceKey,
  occurrencesBetween,
  parseOccurrenceKey,
  recordDoseEventSchema,
} from '@doseberry/shared';

import type { PrismaClient } from '../../db/prisma';
import {
  type DoseEvent as DoseEventRow,
  type Medication as MedicationRow,
  type MedicationSchedule as ScheduleRow,
  type Pet as PetRow,
  Prisma,
} from '../../generated/prisma/client';
import { fromDateOnly, toDateOnly } from '../../lib/dates';
import { AppError } from '../../lib/errors';
import { notFound, requireAccessTo, requireMembership } from '../households/access';
import { ruleOf } from '../schedules/schedules.service';
import { displayEmail } from '../users/users.service';

type EventWithActor = DoseEventRow & { recordedBy: { id: string; email: string } };
type ScheduleWithContext = ScheduleRow & { medication: MedicationRow & { pet: PetRow } };

const withActor = { recordedBy: { select: { id: true, email: true } } } as const;
const withContext = { medication: { include: { pet: true } } } as const;

const DAY_MS = 86_400_000;
/** History is built in chunks of this many days, newest first, until a page is full. */
const HISTORY_CHUNK_DAYS = 14;

/** Opaque history cursor: the last item's instant and key (ties broken by key). */
const encodeCursor = (item: DoseItem) =>
  Buffer.from(`${Date.parse(item.scheduledForUtc)}|${item.key}`).toString('base64url');

function decodeCursor(cursor: string | undefined): { ms: number; key: string } | null {
  if (!cursor) return null;
  const [ms, key] = Buffer.from(cursor, 'base64url').toString().split('|');
  if (!key || !/^\d+$/.test(ms)) throw new AppError(400, 'VALIDATION_FAILED', 'Invalid cursor');
  return { ms: Number(ms), key };
}

/** Newest first; same instant → by key, so cursors are stable. */
const newestFirst = (a: DoseItem, b: DoseItem) =>
  b.scheduledForUtc.localeCompare(a.scheduledForUtc) || b.key.localeCompare(a.key);

const doseNotFound = () => notFound('Dose not found');
const eventNotFound = () => notFound('Dose event not found');

export function toDoseEvent(row: EventWithActor): DoseEvent {
  return {
    id: row.id,
    householdId: row.householdId,
    medicationId: row.medicationId,
    scheduleId: row.scheduleId,
    occurrenceKey: row.scheduleId ? occurrenceKey(row.scheduleId, row.scheduledForUtc) : null,
    status: row.status,
    scheduledForUtc: row.scheduledForUtc.toISOString(),
    recordedAtUtc: row.recordedAtUtc.toISOString(),
    recordedBy: { id: row.recordedBy.id, email: displayEmail(row.recordedBy.email) },
    note: row.note,
    supersedesEventId: row.supersedesEventId,
  };
}

function toDoseItem(
  schedule: ScheduleWithContext,
  scheduledFor: Date,
  event: EventWithActor | null,
): DoseItem {
  const { medication } = schedule;
  return {
    key: occurrenceKey(schedule.id, scheduledFor),
    scheduleId: schedule.id,
    medicationId: medication.id,
    medicationName: medication.name,
    petId: medication.pet.id,
    petName: medication.pet.name,
    petSpecies: medication.pet.species,
    localDate: localDateIn(scheduledFor, schedule.timezone),
    localTime: localTimeIn(scheduledFor, schedule.timezone),
    timezone: schedule.timezone,
    scheduledForUtc: scheduledFor.toISOString(),
    event: event ? toDoseEvent(event) : null,
  };
}

/**
 * Doses a schedule version is responsible for, inside `from..to`. A version owns the doses
 * from when it was saved until it was replaced or turned off, so editing a schedule never
 * creates duplicate doses or makes earlier ones appear overdue. Doses outside the
 * medication's date range are left out.
 */
function occurrencesOf(schedule: ScheduleWithContext, from: Date, to: Date): Date[] {
  const start = schedule.createdAt > from ? schedule.createdAt : from;
  // A version stops owning doses when it's replaced, or its medication or pet is archived.
  let end = to;
  for (const stop of [
    schedule.deactivatedAt,
    schedule.medication.archivedAt,
    schedule.medication.pet.archivedAt,
  ]) {
    if (stop && stop < end) end = stop;
  }
  const { startDate, endDate } = schedule.medication;
  const first = fromDateOnly(startDate);
  const last = endDate ? fromDateOnly(endDate) : null;
  return occurrencesBetween(ruleOf(schedule), start, end)
    .filter((o) => o.localDate >= first && (!last || o.localDate <= last))
    .map((o) => new Date(o.scheduledForUtc));
}

function isScheduledDose(schedule: ScheduleWithContext, instant: Date): boolean {
  const ms = instant.getTime();
  return occurrencesOf(schedule, new Date(ms), new Date(ms + 1)).length === 1;
}

/** Same key + same request → same result; the hash tells "same request" apart (PRD §13). */
function requestHash(parts: Record<string, unknown>): string {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function parseIdempotencyKey(value: unknown): string {
  const parsed = idempotencyKeySchema.safeParse(value);
  if (parsed.success) return parsed.data.toLowerCase();
  throw new AppError(
    400,
    DOSE_ERROR_CODES.IDEMPOTENCY_KEY_REQUIRED,
    'Send a UUID Idempotency-Key header so retries can’t record a dose twice',
  );
}

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

export type RecordResult = { event: DoseEvent; replayed: boolean };

export function createDosesService({
  prisma,
  now = () => new Date(),
}: {
  prisma: PrismaClient;
  /** Injected so tests can pin the time. */
  now?: () => Date;
}) {
  async function loadSchedule(userId: string, scheduleId: string) {
    const schedule = await prisma.medicationSchedule.findUnique({
      where: { id: scheduleId },
      include: withContext,
    });
    if (!schedule) throw doseNotFound();
    await requireAccessTo(prisma, userId, schedule.householdId, doseNotFound);
    return schedule;
  }

  /** The current (latest) event in a correction chain. */
  async function latestOf(eventId: string): Promise<EventWithActor> {
    let current = await prisma.doseEvent.findUniqueOrThrow({
      where: { id: eventId },
      include: { ...withActor, supersededBy: { select: { id: true } } },
    });
    while (current.supersededBy) {
      current = await prisma.doseEvent.findUniqueOrThrow({
        where: { id: current.supersededBy.id },
        include: { ...withActor, supersededBy: { select: { id: true } } },
      });
    }
    return current;
  }

  /** Every event for one dose, oldest first, following the correction chain. */
  async function historyOf(scheduleId: string, scheduledFor: Date): Promise<EventWithActor[]> {
    const rows = await prisma.doseEvent.findMany({
      where: { scheduleId, scheduledForUtc: scheduledFor },
      include: withActor,
      orderBy: { recordedAtUtc: 'asc' },
    });
    const bySupersedes = new Map(rows.map((r) => [r.supersedesEventId, r]));
    const chain: EventWithActor[] = [];
    for (let e = bySupersedes.get(null); e; e = bySupersedes.get(e.id)) chain.push(e);
    return chain;
  }

  async function replay(
    householdId: string,
    key: string,
    hash: string,
  ): Promise<RecordResult | null> {
    const existing = await prisma.doseEvent.findUnique({
      where: { householdId_idempotencyKey: { householdId, idempotencyKey: key } },
      include: withActor,
    });
    if (!existing) return null;
    if (existing.requestHash !== hash) {
      throw new AppError(
        409,
        DOSE_ERROR_CODES.IDEMPOTENCY_KEY_REUSED,
        'This Idempotency-Key was already used for a different request',
      );
    }
    return { event: toDoseEvent(existing), replayed: true };
  }

  const alreadyRecorded = (current: EventWithActor) =>
    new AppError(
      409,
      DOSE_ERROR_CODES.ALREADY_RECORDED,
      'Someone already marked this dose. Correct it if it’s wrong.',
      toDoseEvent(current),
    );

  const superseded = (current: EventWithActor) =>
    new AppError(
      409,
      DOSE_ERROR_CODES.SUPERSEDED,
      'This dose was updated since you opened it.',
      toDoseEvent(current),
    );

  /**
   * One page of dose history for a household or one pet: reported outcomes plus inferred
   * missed doses (no report and past the grace period), newest first.
   */
  async function historyPage(
    scope: { householdId: string; petId?: string },
    query: unknown,
  ): Promise<DoseHistoryPage> {
    const { cursor: rawCursor, limit } = doseHistoryQuerySchema.parse(query);
    const cursor = decodeCursor(rawCursor);
    const schedules = await prisma.medicationSchedule.findMany({
      where: {
        householdId: scope.householdId,
        ...(scope.petId ? { medication: { petId: scope.petId } } : {}),
      },
      include: withContext,
    });
    if (schedules.length === 0) return { items: [], nextCursor: null };

    const byId = new Map(schedules.map((s) => [s.id, s]));
    const earliest = Math.min(...schedules.map((s) => s.createdAt.getTime()));
    const missedBefore = now().getTime() - OVERDUE_GRACE_MINUTES * 60_000;
    // Reports can be made up to a day early, so the first page looks a day ahead.
    let end = cursor ? cursor.ms + 1 : now().getTime() + EARLY_LOG_LIMIT_HOURS * 3_600_000;
    const isAfterCursor = (item: DoseItem) =>
      !cursor ||
      Date.parse(item.scheduledForUtc) < cursor.ms ||
      (Date.parse(item.scheduledForUtc) === cursor.ms && item.key < cursor.key);

    const items: DoseItem[] = [];
    while (end > earliest && items.length <= limit) {
      const start = end - HISTORY_CHUNK_DAYS * DAY_MS;
      const events = await prisma.doseEvent.findMany({
        where: {
          scheduleId: { in: [...byId.keys()] },
          scheduledForUtc: { gte: new Date(start), lt: new Date(end) },
          supersededBy: { is: null },
        },
        include: withActor,
      });
      const logged = new Set<string>();
      for (const e of events) {
        const schedule = byId.get(e.scheduleId ?? '');
        if (!schedule) continue;
        const item = toDoseItem(schedule, e.scheduledForUtc, e);
        logged.add(item.key);
        if (isAfterCursor(item)) items.push(item);
      }
      const missedEnd = Math.min(end, missedBefore);
      if (missedEnd > start) {
        for (const schedule of schedules) {
          for (const at of occurrencesOf(schedule, new Date(start), new Date(missedEnd))) {
            const item = toDoseItem(schedule, at, null);
            if (!logged.has(item.key) && isAfterCursor(item)) items.push(item);
          }
        }
      }
      end = start;
    }

    items.sort(newestFirst);
    const page = items.slice(0, limit);
    const more = items.length > limit || (page.length === limit && end > earliest);
    return { items: page, nextCursor: more ? encodeCursor(page[page.length - 1]) : null };
  }

  return {
    /** Household-wide history, for the History tab. */
    async householdHistory(userId: string, householdId: string, query: unknown) {
      await requireMembership(prisma, userId, householdId);
      return historyPage({ householdId }, query);
    },

    /** One pet's timeline, including archived pets and medications. */
    async petHistory(userId: string, petId: string, query: unknown) {
      const pet = await prisma.pet.findUnique({ where: { id: petId } });
      const petNotFound = () => notFound('Pet not found');
      if (!pet) throw petNotFound();
      await requireAccessTo(prisma, userId, pet.householdId, petNotFound);
      return historyPage({ householdId: pet.householdId, petId }, query);
    },

    /** Scheduled doses in a window across the household, each with its current outcome. */
    async listWindow(userId: string, householdId: string, query: unknown): Promise<DoseItem[]> {
      await requireMembership(prisma, userId, householdId);
      const window = dosesWindowSchema.parse(query);
      const from = new Date(window.from);
      const to = new Date(window.to);

      const schedules = await prisma.medicationSchedule.findMany({
        where: {
          householdId,
          createdAt: { lt: to },
          OR: [{ active: true }, { deactivatedAt: { gt: from } }],
          medication: { archivedAt: null, pet: { archivedAt: null } },
        },
        include: withContext,
      });
      if (schedules.length === 0) return [];

      const events = await prisma.doseEvent.findMany({
        where: {
          scheduleId: { in: schedules.map((s) => s.id) },
          scheduledForUtc: { gte: from, lt: to },
          supersededBy: { is: null },
        },
        include: withActor,
      });
      const current = new Map(
        events.map((e) => [occurrenceKey(e.scheduleId ?? '', e.scheduledForUtc), e]),
      );

      return schedules
        .flatMap((s) =>
          occurrencesOf(s, from, to).map((at) =>
            toDoseItem(s, at, current.get(occurrenceKey(s.id, at)) ?? null),
          ),
        )
        .sort(
          (a, b) =>
            a.scheduledForUtc.localeCompare(b.scheduledForUtc) ||
            a.petName.localeCompare(b.petName) ||
            a.medicationName.localeCompare(b.medicationName),
        );
    },

    /** One dose by its occurrence key, with its full correction history. */
    async get(userId: string, key: string): Promise<DoseDetail> {
      const parsed = parseOccurrenceKey(key);
      if (!parsed) throw doseNotFound();
      const schedule = await loadSchedule(userId, parsed.scheduleId);
      const at = new Date(parsed.scheduledForUtc);
      const history = await historyOf(schedule.id, at);
      if (history.length === 0 && !isScheduledDose(schedule, at)) {
        throw new AppError(
          404,
          DOSE_ERROR_CODES.NOT_SCHEDULED,
          'This dose is no longer scheduled. Its reminder times may have changed.',
        );
      }
      const { medication } = schedule;
      return {
        ...toDoseItem(schedule, at, history.at(-1) ?? null),
        medication: {
          strength: medication.strength,
          form: medication.form,
          instructions: medication.instructions,
        },
        history: history.map(toDoseEvent),
        scheduleActive: schedule.active && !medication.archivedAt,
      };
    },

    /**
     * Records the first outcome for a scheduled dose. Retrying with the same Idempotency-Key
     * returns the original event; a second, different report for the same dose is refused
     * (ALREADY_RECORDED) so nobody's report is silently overwritten.
     */
    async record(userId: string, idempotencyKey: unknown, body: unknown): Promise<RecordResult> {
      const key = parseIdempotencyKey(idempotencyKey);
      const input = recordDoseEventSchema.parse(body);
      const schedule = await loadSchedule(userId, input.scheduleId);
      const at = new Date(input.scheduledForUtc);
      const hash = requestHash({
        op: 'record',
        userId,
        scheduleId: schedule.id,
        scheduledForUtc: at.toISOString(),
        status: input.status,
        note: input.note || null,
      });

      const replayed = await replay(schedule.householdId, key, hash);
      if (replayed) return replayed;

      if (schedule.medication.archivedAt || schedule.medication.pet.archivedAt) {
        throw new AppError(
          409,
          MEDICATION_ERROR_CODES.ARCHIVED,
          'This medication is archived, so its doses can’t be logged.',
        );
      }
      if (!isScheduledDose(schedule, at)) {
        throw new AppError(
          422,
          DOSE_ERROR_CODES.NOT_SCHEDULED,
          'There’s no dose scheduled at that time.',
        );
      }
      if (at.getTime() - now().getTime() > EARLY_LOG_LIMIT_HOURS * 3_600_000) {
        throw new AppError(
          422,
          DOSE_ERROR_CODES.TOO_EARLY,
          'This dose is too far ahead to mark yet.',
        );
      }

      const existing = await historyOf(schedule.id, at);
      const last = existing.at(-1);
      if (last) throw alreadyRecorded(last);

      const create = () =>
        prisma.$transaction(async (tx) => {
          const occurrence = await tx.doseOccurrence.upsert({
            where: { scheduleId_scheduledForUtc: { scheduleId: schedule.id, scheduledForUtc: at } },
            create: {
              scheduleId: schedule.id,
              scheduledForUtc: at,
              localDate: toDateOnly(localDateIn(at, schedule.timezone)),
              timezone: schedule.timezone,
            },
            update: {},
          });
          return tx.doseEvent.create({
            data: {
              householdId: schedule.householdId,
              medicationId: schedule.medicationId,
              scheduleId: schedule.id,
              occurrenceId: occurrence.id,
              firstForOccurrenceId: occurrence.id,
              status: input.status,
              scheduledForUtc: at,
              recordedAtUtc: now(),
              recordedByUserId: userId,
              note: input.note || null,
              idempotencyKey: key,
              requestHash: hash,
            },
            include: withActor,
          });
        });

      // A unique violation means a concurrent request won: the same retry (replay it), another
      // person's report (ALREADY_RECORDED), or the occurrence row being created (try again).
      for (let attempt = 0; ; attempt += 1) {
        try {
          return { event: toDoseEvent(await create()), replayed: false };
        } catch (err) {
          if (!isUniqueViolation(err)) throw err;
          const again = await replay(schedule.householdId, key, hash);
          if (again) return again;
          const winner = (await historyOf(schedule.id, at)).at(-1);
          if (winner) throw alreadyRecorded(winner);
          if (attempt >= 1) throw err;
        }
      }
    },

    /** Appends a correction to the latest event of a dose. History is never edited (PRD §8). */
    async correct(
      userId: string,
      eventId: string,
      idempotencyKey: unknown,
      body: unknown,
    ): Promise<RecordResult> {
      const key = parseIdempotencyKey(idempotencyKey);
      const input = correctDoseEventSchema.parse(body);
      const target = await prisma.doseEvent.findUnique({
        where: { id: eventId },
        include: { supersededBy: { select: { id: true } } },
      });
      if (!target) throw eventNotFound();
      await requireAccessTo(prisma, userId, target.householdId, eventNotFound);
      const hash = requestHash({
        op: 'correct',
        userId,
        eventId: target.id,
        status: input.status,
        note: input.note || null,
      });

      const replayed = await replay(target.householdId, key, hash);
      if (replayed) return replayed;
      if (target.supersededBy) throw superseded(await latestOf(target.id));

      try {
        const row = await prisma.doseEvent.create({
          data: {
            householdId: target.householdId,
            medicationId: target.medicationId,
            scheduleId: target.scheduleId,
            occurrenceId: target.occurrenceId,
            status: input.status,
            scheduledForUtc: target.scheduledForUtc,
            recordedAtUtc: now(),
            recordedByUserId: userId,
            note: input.note || null,
            idempotencyKey: key,
            requestHash: hash,
            supersedesEventId: target.id,
          },
          include: withActor,
        });
        return { event: toDoseEvent(row), replayed: false };
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
        const again = await replay(target.householdId, key, hash);
        if (again) return again;
        throw superseded(await latestOf(target.id));
      }
    },
  };
}

export type DosesService = ReturnType<typeof createDosesService>;
