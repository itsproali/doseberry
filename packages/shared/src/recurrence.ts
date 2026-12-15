/**
 * Recurrence engine (PRD §13). Schedules are stored as local wall time + IANA timezone and
 * turned into UTC instants here, never the other way round.
 *
 * Daylight-saving rules (same as RFC 5545 and Temporal's "compatible" mode):
 * - Gap (the clock jumps forward, e.g. 02:30 doesn't exist): the time moves forward by the
 *   length of the gap, to the next valid local time (02:30 → 03:30).
 * - Repeated hour (the clock falls back, e.g. 01:30 happens twice): the first occurrence wins.
 *
 * Only uses `Intl`, so it runs the same on Hermes (mobile) and Node (API).
 */
import type { RecurrenceKind } from './domain';

/** A schedule's recurring intent, as the engine needs it. Dates are "YYYY-MM-DD", times "HH:mm". */
export type RecurrenceRule = {
  timezone: string;
  times: string[];
  recurrence:
    | { kind: Extract<RecurrenceKind, 'DAILY'> }
    | { kind: Extract<RecurrenceKind, 'WEEKDAYS'>; weekdays: number[] }
    | { kind: Extract<RecurrenceKind, 'INTERVAL'>; everyNDays: number };
  startDate: string;
  endDate?: string | null;
};

export type Occurrence = {
  /** The local calendar day the dose belongs to, "YYYY-MM-DD". */
  localDate: string;
  /** The wall time as scheduled, "HH:mm" (before any DST gap shift). */
  localTime: string;
  /** The real instant, ISO 8601 in UTC. */
  scheduledForUtc: string;
};

const DAY_MS = 86_400_000;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** True when the runtime knows this IANA timezone. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** Wall-clock fields of an instant in a timezone. */
function wallFields(instantMs: number, timeZone: string) {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(new Date(instantMs))) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    // Some engines print midnight as "24" with hour12: false.
    hour: parts.hour === 24 ? 0 : parts.hour,
    minute: parts.minute,
    second: parts.second,
  };
}

/** Offset (local − UTC) in ms at an instant. */
function offsetAt(instantMs: number, timeZone: string): number {
  const f = wallFields(instantMs, timeZone);
  const asUtc = Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute, f.second);
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

const pad = (n: number) => String(n).padStart(2, '0');

function parseDate(date: string): [number, number, number] {
  const [y, m, d] = date.split('-').map(Number);
  return [y, m, d];
}

/** "YYYY-MM-DD" as days since 1970-01-01 (pure calendar arithmetic, no timezone). */
function dayNumber(date: string): number {
  const [y, m, d] = parseDate(date);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

function dateFromDayNumber(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

/** Adds whole calendar days to "YYYY-MM-DD". */
export function addDays(date: string, days: number): string {
  return dateFromDayNumber(dayNumber(date) + days);
}

/** 0 = Sunday … 6 = Saturday, for a calendar date. */
export function weekdayOf(date: string): number {
  return new Date(dayNumber(date) * DAY_MS).getUTCDay();
}

/** The local calendar date of an instant in a timezone, "YYYY-MM-DD". */
export function localDateIn(instant: Date, timeZone: string): string {
  const f = wallFields(instant.getTime(), timeZone);
  return `${f.year}-${pad(f.month)}-${pad(f.day)}`;
}

/** The local wall time of an instant in a timezone, "HH:mm". */
export function localTimeIn(instant: Date, timeZone: string): string {
  const f = wallFields(instant.getTime(), timeZone);
  return `${pad(f.hour)}:${pad(f.minute)}`;
}

/**
 * The UTC instant for a local date + wall time in a timezone, applying the DST rules above.
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = parseDate(date);
  const [hh, mm] = time.split(':').map(Number);
  const wallMs = Date.UTC(y, m - 1, d, hh, mm);

  // A transition never happens twice within a day, so the offsets a day either side are the
  // only two that can apply to this wall time.
  const before = offsetAt(wallMs - DAY_MS, timeZone);
  const after = offsetAt(wallMs + DAY_MS, timeZone);
  const valid = [...new Set([before, after])]
    .map((offset) => wallMs - offset)
    .filter((instant) => wallMs - offsetAt(instant, timeZone) === instant)
    .sort((a, b) => a - b);

  // Repeated hour → the earlier instant. Gap → read with the pre-gap offset, which lands
  // the same distance past the gap as the wall time was into it.
  return new Date(valid[0] ?? wallMs - before);
}

/** Whether the rule has doses on a local calendar date. */
export function occursOn(rule: RecurrenceRule, date: string): boolean {
  if (date < rule.startDate) return false;
  if (rule.endDate && date > rule.endDate) return false;
  switch (rule.recurrence.kind) {
    case 'DAILY':
      return true;
    case 'WEEKDAYS':
      return rule.recurrence.weekdays.includes(weekdayOf(date));
    case 'INTERVAL':
      return (dayNumber(date) - dayNumber(rule.startDate)) % rule.recurrence.everyNDays === 0;
  }
}

/** Doses on one local date, sorted, with any duplicates from DST shifts removed. */
function occurrencesOnDate(rule: RecurrenceRule, date: string): Occurrence[] {
  if (!occursOn(rule, date)) return [];
  const seen = new Set<string>();
  const result: Occurrence[] = [];
  for (const time of [...rule.times].sort()) {
    const scheduledForUtc = zonedTimeToUtc(date, time, rule.timezone).toISOString();
    if (seen.has(scheduledForUtc)) continue;
    seen.add(scheduledForUtc);
    result.push({ localDate: date, localTime: time, scheduledForUtc });
  }
  return result;
}

/** Every dose with `from <= instant < to`, in time order. */
export function occurrencesBetween(rule: RecurrenceRule, from: Date, to: Date): Occurrence[] {
  const fromMs = from.getTime();
  const toMs = to.getTime();
  if (toMs <= fromMs) return [];

  // One day of slack each side covers any UTC offset and DST shift.
  let date = addDays(localDateIn(from, rule.timezone), -1);
  const last = addDays(localDateIn(to, rule.timezone), 1);
  const result: Occurrence[] = [];
  for (; date <= last; date = addDays(date, 1)) {
    if (rule.endDate && date > rule.endDate) break;
    for (const occurrence of occurrencesOnDate(rule, date)) {
      const ms = Date.parse(occurrence.scheduledForUtc);
      if (ms >= fromMs && ms < toMs) result.push(occurrence);
    }
  }
  return result;
}

/** The longest gap between two doses a supported rule can have, plus slack. */
const SEARCH_DAYS = 400;

/** The first dose at or after `after`, or null when the schedule has ended. */
export function nextOccurrence(rule: RecurrenceRule, after: Date): Occurrence | null {
  const afterMs = after.getTime();
  let date = addDays(localDateIn(after, rule.timezone), -1);
  if (date < rule.startDate) date = rule.startDate;
  for (let i = 0; i < SEARCH_DAYS; i += 1, date = addDays(date, 1)) {
    if (rule.endDate && date > rule.endDate) return null;
    const found = occurrencesOnDate(rule, date).find(
      (o) => Date.parse(o.scheduledForUtc) >= afterMs,
    );
    if (found) return found;
  }
  return null;
}
