import { z } from 'zod';

import { DOSE_STATUSES, type DoseStatus, type Species } from './domain';

/**
 * Minutes after a dose's time during which it shows as "due". After that it shows as
 * overdue: an inference drawn at read time, never stored and never a user report (PRD §8).
 */
export const OVERDUE_GRACE_MINUTES = 60;

/** Doses can be marked up to this far ahead of their time (giving one a little early). */
export const EARLY_LOG_LIMIT_HOURS = 24;

/** The longest window GET /households/:id/doses returns in one call. */
export const MAX_DOSE_WINDOW_DAYS = 15;

/**
 * A scheduled dose's stable identity: the schedule version plus the instant it's due.
 * Used in URLs (`/dose/<key>`, notification deep links) before any event exists.
 */
export function occurrenceKey(scheduleId: string, scheduledForUtc: string | Date): string {
  const ms =
    typeof scheduledForUtc === 'string' ? Date.parse(scheduledForUtc) : scheduledForUtc.getTime();
  return `${scheduleId}.${ms}`;
}

const keyPattern = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(\d{1,15})$/i;

/** The schedule id and instant in a key, or null when it isn't one. */
export function parseOccurrenceKey(
  key: string,
): { scheduleId: string; scheduledForUtc: string } | null {
  const match = keyPattern.exec(key);
  if (!match) return null;
  const date = new Date(Number(match[2]));
  if (Number.isNaN(date.getTime())) return null;
  return { scheduleId: match[1].toLowerCase(), scheduledForUtc: date.toISOString() };
}

const noteSchema = z.string().trim().max(1000, 'Use at most 1000 characters');

/** Body of POST /v1/dose-events. The Idempotency-Key header carries a client-generated UUID. */
export const recordDoseEventSchema = z.object({
  scheduleId: z.uuid(),
  scheduledForUtc: z.iso.datetime(),
  status: z.enum(DOSE_STATUSES, 'Choose given or skipped'),
  note: noteSchema.optional(),
});
export type RecordDoseEventInput = z.input<typeof recordDoseEventSchema>;

/** Body of POST /v1/dose-events/:id/corrections. Appends; never edits the original. */
export const correctDoseEventSchema = z.object({
  status: z.enum(DOSE_STATUSES, 'Choose given or skipped'),
  note: noteSchema.optional(),
});
export type CorrectDoseEventInput = z.input<typeof correctDoseEventSchema>;

export const idempotencyKeySchema = z.uuid('Idempotency-Key must be a UUID');

/** Query of GET /v1/households/:id/doses: doses due with `from <= time < to`. */
export const dosesWindowSchema = z
  .object({ from: z.iso.datetime(), to: z.iso.datetime() })
  .refine((v) => Date.parse(v.to) > Date.parse(v.from), {
    message: '`to` must be after `from`',
    path: ['to'],
  })
  .refine((v) => Date.parse(v.to) - Date.parse(v.from) <= MAX_DOSE_WINDOW_DAYS * 86_400_000, {
    message: `Ask for at most ${MAX_DOSE_WINDOW_DAYS} days at a time`,
    path: ['to'],
  });

export type DoseActor = { id: string; email: string };

/** A reported outcome. Corrections are new events that supersede an earlier one. */
export type DoseEvent = {
  id: string;
  householdId: string;
  medicationId: string;
  scheduleId: string | null;
  occurrenceKey: string | null;
  status: DoseStatus;
  scheduledForUtc: string;
  recordedAtUtc: string;
  recordedBy: DoseActor;
  note: string | null;
  supersedesEventId: string | null;
};

/** A scheduled dose and its latest reported outcome, if any. */
export type DoseItem = {
  key: string;
  scheduleId: string;
  medicationId: string;
  medicationName: string;
  petId: string;
  petName: string;
  petSpecies: Species;
  /** "YYYY-MM-DD" and "HH:mm" in the schedule's timezone. */
  localDate: string;
  localTime: string;
  timezone: string;
  scheduledForUtc: string;
  /** The current outcome (the latest correction), or null when nobody has reported one. */
  event: DoseEvent | null;
};

/** GET /v1/doses/:key: one dose with what the dose screen needs. */
export type DoseDetail = DoseItem & {
  medication: { strength: string | null; form: string | null; instructions: string };
  /** Every reported outcome, oldest first; the last one is current. */
  history: DoseEvent[];
  /** False when the schedule was edited or turned off; it can still be logged and corrected. */
  scheduleActive: boolean;
};

export type DoseDisplayStatus = 'given' | 'skipped' | 'due' | 'overdue' | 'upcoming';

/** What to show for a dose right now. Overdue is inferred from the time, never reported. */
export function doseDisplayStatus(
  dose: Pick<DoseItem, 'scheduledForUtc' | 'event'>,
  now: Date = new Date(),
): DoseDisplayStatus {
  if (dose.event) return dose.event.status === 'GIVEN' ? 'given' : 'skipped';
  const due = Date.parse(dose.scheduledForUtc);
  if (now.getTime() < due) return 'upcoming';
  if (now.getTime() < due + OVERDUE_GRACE_MINUTES * 60_000) return 'due';
  return 'overdue';
}

/** Stable error codes for dose endpoints. */
export const DOSE_ERROR_CODES = {
  IDEMPOTENCY_KEY_REQUIRED: 'IDEMPOTENCY_KEY_REQUIRED',
  /** The same Idempotency-Key was sent with a different request. */
  IDEMPOTENCY_KEY_REUSED: 'IDEMPOTENCY_KEY_REUSED',
  /** Someone already reported this dose; correct their event instead. `details` = current event. */
  ALREADY_RECORDED: 'ALREADY_RECORDED',
  /** The event was already corrected; correct the latest one. `details` = current event. */
  SUPERSEDED: 'SUPERSEDED',
  /** The schedule has no dose at that time (or not while that version was in use). */
  NOT_SCHEDULED: 'NOT_SCHEDULED',
  /** Too far ahead to mark yet. */
  TOO_EARLY: 'TOO_EARLY',
} as const;

/** History pages (M8): newest first. Unlogged doses past the grace period appear as inferred. */
export const DOSE_HISTORY_PAGE_SIZE = 30;

export const doseHistoryQuerySchema = z.object({
  cursor: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(DOSE_HISTORY_PAGE_SIZE),
});

/** `event: null` in history means nobody reported the dose: overdue, inferred, never confirmed. */
export type DoseHistoryPage = { items: DoseItem[]; nextCursor: string | null };
