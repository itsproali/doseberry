import { z } from 'zod';

import { RECURRENCE_KINDS } from './domain';
import {
  isValidTimeZone,
  nextOccurrence,
  type Occurrence,
  type RecurrenceRule,
  zonedTimeToUtc,
} from './recurrence';

/** Local wall-clock time, 24h "HH:mm". Recurrence is never stored as fixed UTC (PRD §13). */
export const localTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm (24h)');

/** IANA timezone identifier such as "Asia/Dhaka". */
export const timezoneSchema = z
  .string()
  .min(1)
  .max(64)
  .refine(isValidTimeZone, 'Unknown time zone');

export const MAX_TIMES_PER_DAY = 12;
export const MIN_INTERVAL_DAYS = 2;
export const MAX_INTERVAL_DAYS = 90;

const sortedUnique = <T extends string | number>(values: T[]) =>
  [...new Set(values)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

const timesSchema = z
  .array(localTimeSchema)
  .min(1, 'Add at least one time')
  .max(MAX_TIMES_PER_DAY, `Use at most ${MAX_TIMES_PER_DAY} times a day`)
  .transform(sortedUnique);

export const recurrenceSchema = z.discriminatedUnion(
  'kind',
  [
    z.object({ kind: z.literal(RECURRENCE_KINDS[0]) }),
    z.object({
      kind: z.literal(RECURRENCE_KINDS[1]),
      /** 0 = Sunday … 6 = Saturday */
      weekdays: z
        .array(z.number().int().min(0).max(6))
        .min(1, 'Choose at least one day')
        .max(7)
        .transform(sortedUnique),
    }),
    z.object({
      kind: z.literal(RECURRENCE_KINDS[2]),
      everyNDays: z
        .number()
        .int()
        .min(MIN_INTERVAL_DAYS, `Use at least ${MIN_INTERVAL_DAYS} days`)
        .max(MAX_INTERVAL_DAYS, `Use at most ${MAX_INTERVAL_DAYS} days`),
    }),
  ],
  'Choose how often',
);

const endAfterStart = (value: { startDate?: string; endDate?: string | null }) =>
  !value.startDate || !value.endDate || value.endDate >= value.startDate;
const endAfterStartIssue = {
  message: 'End date must be on or after the start date',
  path: ['endDate'],
};

export const createScheduleSchema = z
  .object({
    timezone: timezoneSchema,
    times: timesSchema,
    recurrence: recurrenceSchema,
    startDate: z.iso.date('Use a valid date'),
    endDate: z.iso.date('Use a valid date').optional(),
  })
  .refine(endAfterStart, endAfterStartIssue);
export type CreateScheduleInput = z.input<typeof createScheduleSchema>;

/**
 * PATCH body: send only what changes. The API never edits a schedule in place: it saves a new
 * version and retires the old one, so past doses keep pointing at the times they were due.
 */
export const updateScheduleSchema = z
  .object({
    timezone: timezoneSchema,
    times: timesSchema,
    recurrence: recurrenceSchema,
    startDate: z.iso.date('Use a valid date'),
    endDate: z.iso.date('Use a valid date').nullable(),
  })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Nothing to update')
  .refine(endAfterStart, endAfterStartIssue);
export type UpdateScheduleInput = z.input<typeof updateScheduleSchema>;

export type Schedule = RecurrenceRule & {
  id: string;
  householdId: string;
  medicationId: string;
  endDate: string | null;
  active: boolean;
  /** 1 for a new schedule; each edit saves version + 1. */
  version: number;
  /** The version this one replaced, if any. */
  supersedesScheduleId: string | null;
  /** When an edit or delete retired this version. */
  deactivatedAt: string | null;
  /** Next dose from now, or null when the schedule has ended or is inactive. */
  nextOccurrence: Occurrence | null;
  createdAt: string;
  updatedAt: string;
};

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** "Every day", "Mon, Wed, Fri", "Weekdays", "Every 3 days". */
export function describeRecurrence(recurrence: RecurrenceRule['recurrence']): string {
  switch (recurrence.kind) {
    case 'DAILY':
      return 'Every day';
    case 'WEEKDAYS': {
      const days = sortedUnique(recurrence.weekdays);
      if (days.length === 7) return 'Every day';
      if (days.join() === '1,2,3,4,5') return 'Weekdays';
      if (days.join() === '0,6') return 'Weekends';
      return days.map((d) => WEEKDAY_SHORT[d]).join(', ');
    }
    case 'INTERVAL':
      return `Every ${recurrence.everyNDays} days`;
  }
}

/**
 * The next dose of a schedule that also falls inside its medication's date range.
 * The medication range clips doses rather than shifting the schedule's start, so an
 * "every N days" rhythm keeps counting from the schedule's own start date.
 */
export function nextDoseWithin(
  rule: RecurrenceRule,
  medication: { startDate: string; endDate: string | null },
  after: Date,
): Occurrence | null {
  const medicationStart = zonedTimeToUtc(medication.startDate, '00:00', rule.timezone);
  const from = after > medicationStart ? after : medicationStart;
  const next = nextOccurrence(rule, from);
  if (!next || (medication.endDate && next.localDate > medication.endDate)) return null;
  return next;
}
