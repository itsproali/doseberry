import {
  MEDICATION_ERROR_CODES,
  type RecurrenceRule,
  type Schedule,
  createScheduleSchema,
  nextDoseWithin,
  updateScheduleSchema,
} from '@doseberry/shared';
import { z } from 'zod';

import type { PrismaClient } from '../../db/prisma';
import type {
  Medication as MedicationRow,
  MedicationSchedule as ScheduleRow,
  Prisma,
} from '../../generated/prisma/client';
import { fromDateOnly, toDateOnly } from '../../lib/dates';
import { AppError } from '../../lib/errors';
import { notFound, requireAccessTo } from '../households/access';

const listQuerySchema = z.object({
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const scheduleNotFound = () => notFound('Schedule not found');
const medicationNotFound = () => notFound('Medication not found');

export function ruleOf(row: ScheduleRow): RecurrenceRule {
  const base = {
    timezone: row.timezone,
    times: row.localTimes,
    startDate: fromDateOnly(row.startDate),
    endDate: row.endDate ? fromDateOnly(row.endDate) : null,
  };
  switch (row.recurrenceKind) {
    case 'DAILY':
      return { ...base, recurrence: { kind: 'DAILY' } };
    case 'WEEKDAYS':
      return { ...base, recurrence: { kind: 'WEEKDAYS', weekdays: row.weekdays } };
    case 'INTERVAL':
      return { ...base, recurrence: { kind: 'INTERVAL', everyNDays: row.everyNDays ?? 2 } };
  }
}

type MedicationDates = Pick<MedicationRow, 'startDate' | 'endDate' | 'archivedAt'>;

export function toSchedule(
  row: ScheduleRow,
  medication: MedicationDates,
  now = new Date(),
): Schedule {
  const rule = ruleOf(row);
  const live = row.active && !medication.archivedAt;
  return {
    ...rule,
    endDate: rule.endDate ?? null,
    id: row.id,
    householdId: row.householdId,
    medicationId: row.medicationId,
    active: row.active,
    version: row.version,
    supersedesScheduleId: row.supersedesScheduleId,
    deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
    nextOccurrence: live
      ? nextDoseWithin(
          rule,
          {
            startDate: fromDateOnly(medication.startDate),
            endDate: medication.endDate ? fromDateOnly(medication.endDate) : null,
          },
          now,
        )
      : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Columns for a rule; the schema has already sorted and de-duplicated times and weekdays. */
function ruleColumns(rule: RecurrenceRule) {
  return {
    timezone: rule.timezone,
    localTimes: rule.times,
    recurrenceKind: rule.recurrence.kind,
    weekdays: rule.recurrence.kind === 'WEEKDAYS' ? rule.recurrence.weekdays : [],
    everyNDays: rule.recurrence.kind === 'INTERVAL' ? rule.recurrence.everyNDays : null,
    startDate: toDateOnly(rule.startDate),
    endDate: rule.endDate ? toDateOnly(rule.endDate) : null,
  } satisfies Partial<Prisma.MedicationScheduleUncheckedCreateInput>;
}

const sameRule = (a: RecurrenceRule, b: RecurrenceRule) =>
  JSON.stringify(ruleColumns(a)) === JSON.stringify(ruleColumns(b));

const inactive = () =>
  new AppError(
    409,
    MEDICATION_ERROR_CODES.INACTIVE,
    'This schedule was replaced or turned off. Open the medication to see its current schedule.',
  );

export function createSchedulesService({ prisma }: { prisma: PrismaClient }) {
  async function loadMedication(userId: string, medicationId: string, owner = false) {
    const medication = await prisma.medication.findUnique({ where: { id: medicationId } });
    if (!medication) throw medicationNotFound();
    await requireAccessTo(prisma, userId, medication.householdId, medicationNotFound, { owner });
    return medication;
  }

  async function loadSchedule(userId: string, scheduleId: string, owner = false) {
    const schedule = await prisma.medicationSchedule.findUnique({
      where: { id: scheduleId },
      include: { medication: true },
    });
    if (!schedule) throw scheduleNotFound();
    await requireAccessTo(prisma, userId, schedule.householdId, scheduleNotFound, { owner });
    return schedule;
  }

  return {
    async list(userId: string, medicationId: string, query: unknown): Promise<Schedule[]> {
      const { includeInactive } = listQuerySchema.parse(query);
      const medication = await loadMedication(userId, medicationId);
      const rows = await prisma.medicationSchedule.findMany({
        where: { medicationId, ...(includeInactive ? {} : { active: true }) },
        orderBy: [{ active: 'desc' }, { createdAt: 'asc' }],
      });
      const now = new Date();
      return rows.map((row) => toSchedule(row, medication, now));
    },

    async create(userId: string, medicationId: string, body: unknown): Promise<Schedule> {
      const input = createScheduleSchema.parse(body);
      const medication = await loadMedication(userId, medicationId, true);
      if (medication.archivedAt) {
        throw new AppError(
          409,
          MEDICATION_ERROR_CODES.ARCHIVED,
          'This medication is archived. Restore it before adding a schedule.',
        );
      }
      const row = await prisma.medicationSchedule.create({
        data: { householdId: medication.householdId, medicationId, ...ruleColumns(input) },
      });
      return toSchedule(row, medication);
    },

    async get(userId: string, scheduleId: string): Promise<Schedule> {
      const schedule = await loadSchedule(userId, scheduleId);
      return toSchedule(schedule, schedule.medication);
    },

    /**
     * Saves the edit as a new version and retires the current one. Dose events keep
     * referencing the version they were recorded against, so history never changes (PRD §8).
     */
    async update(userId: string, scheduleId: string, body: unknown): Promise<Schedule> {
      const input = updateScheduleSchema.parse(body);
      const current = await loadSchedule(userId, scheduleId, true);
      if (!current.active) throw inactive();

      const before = ruleOf(current);
      const merged = createScheduleSchema.parse({
        timezone: input.timezone ?? before.timezone,
        times: input.times ?? before.times,
        recurrence: input.recurrence ?? before.recurrence,
        startDate: input.startDate ?? before.startDate,
        endDate:
          input.endDate === undefined
            ? (before.endDate ?? undefined)
            : (input.endDate ?? undefined),
      });
      if (sameRule(before, merged)) return toSchedule(current, current.medication);

      const now = new Date();
      const next = await prisma.$transaction(async (tx) => {
        // Conditional update: two edits racing on the same version can't both win.
        const retired = await tx.medicationSchedule.updateMany({
          where: { id: current.id, active: true },
          data: { active: false, deactivatedAt: now },
        });
        if (retired.count !== 1) throw inactive();
        return tx.medicationSchedule.create({
          data: {
            householdId: current.householdId,
            medicationId: current.medicationId,
            version: current.version + 1,
            supersedesScheduleId: current.id,
            ...ruleColumns(merged),
          },
        });
      });
      return toSchedule(next, current.medication, now);
    },

    /** Turns the schedule off. The row stays so past doses keep their reference. */
    async deactivate(userId: string, scheduleId: string): Promise<void> {
      const schedule = await loadSchedule(userId, scheduleId, true);
      if (!schedule.active) return;
      await prisma.medicationSchedule.update({
        where: { id: schedule.id },
        data: { active: false, deactivatedAt: new Date() },
      });
    },
  };
}

export type SchedulesService = ReturnType<typeof createSchedulesService>;
