import { describe, expect, it } from 'vitest';

import {
  type RecurrenceRule,
  addDays,
  isValidTimeZone,
  localDateIn,
  nextOccurrence,
  occurrencesBetween,
  occursOn,
  weekdayOf,
  zonedTimeToUtc,
} from '../src/recurrence';
import { createScheduleSchema, describeRecurrence, nextDoseWithin } from '../src/schedules';

const utc = (iso: string) => zonedTimeToUtc(iso.slice(0, 10), iso.slice(11, 16), 'UTC');
const at = (date: string, time: string, tz: string) => zonedTimeToUtc(date, time, tz).toISOString();

const daily = (overrides: Partial<RecurrenceRule> = {}): RecurrenceRule => ({
  timezone: 'Asia/Dhaka',
  times: ['08:00', '20:00'],
  recurrence: { kind: 'DAILY' },
  startDate: '2026-12-01',
  ...overrides,
});

describe('calendar helpers', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('knows the weekday of a date', () => {
    expect(weekdayOf('2026-12-15')).toBe(2); // Tuesday
    expect(weekdayOf('2026-12-13')).toBe(0); // Sunday
  });

  it('reads the local date of an instant', () => {
    expect(localDateIn(new Date('2026-12-15T20:00:00Z'), 'Asia/Dhaka')).toBe('2026-12-16');
    expect(localDateIn(new Date('2026-12-15T03:00:00Z'), 'America/New_York')).toBe('2026-12-14');
  });

  it('validates timezones', () => {
    expect(isValidTimeZone('Asia/Dhaka')).toBe(true);
    expect(isValidTimeZone('Mars/Olympus')).toBe(false);
  });
});

describe('zonedTimeToUtc', () => {
  it('converts plain wall times', () => {
    expect(at('2026-12-15', '08:00', 'Asia/Dhaka')).toBe('2026-12-15T02:00:00.000Z');
    expect(at('2026-07-01', '08:00', 'America/New_York')).toBe('2026-07-01T12:00:00.000Z');
    expect(at('2026-12-01', '08:00', 'America/New_York')).toBe('2026-12-01T13:00:00.000Z');
    expect(at('2026-12-15', '05:45', 'Asia/Kathmandu')).toBe('2026-12-15T00:00:00.000Z');
  });

  it('moves a time inside a spring-forward gap to the next valid time', () => {
    // New York, 8 Mar 2026: 02:00 → 03:00, so 02:30 does not exist and becomes 03:30 EDT.
    expect(at('2026-03-08', '02:30', 'America/New_York')).toBe('2026-03-08T07:30:00.000Z');
    expect(at('2026-03-08', '02:00', 'America/New_York')).toBe('2026-03-08T07:00:00.000Z');
    expect(at('2026-03-08', '03:00', 'America/New_York')).toBe('2026-03-08T07:00:00.000Z');
    // London, 29 Mar 2026: 01:00 → 02:00.
    expect(at('2026-03-29', '01:15', 'Europe/London')).toBe('2026-03-29T01:15:00.000Z');
  });

  it('picks the first of a repeated fall-back time', () => {
    // New York, 1 Nov 2026: 01:00–02:00 happens twice (EDT then EST). First = 05:30 UTC.
    expect(at('2026-11-01', '01:30', 'America/New_York')).toBe('2026-11-01T05:30:00.000Z');
    // London, 25 Oct 2026: 01:00–02:00 happens twice (BST then GMT). First = 00:30 UTC.
    expect(at('2026-10-25', '01:30', 'Europe/London')).toBe('2026-10-25T00:30:00.000Z');
  });

  it('handles southern-hemisphere DST', () => {
    // Sydney, 4 Oct 2026: 02:00 → 03:00 (AEST → AEDT).
    expect(at('2026-10-04', '02:30', 'Australia/Sydney')).toBe('2026-10-03T16:30:00.000Z');
  });
});

describe('occursOn', () => {
  it('respects the date range', () => {
    const rule = daily({ endDate: '2026-12-10' });
    expect(occursOn(rule, '2026-11-30')).toBe(false);
    expect(occursOn(rule, '2026-12-01')).toBe(true);
    expect(occursOn(rule, '2026-12-10')).toBe(true);
    expect(occursOn(rule, '2026-12-11')).toBe(false);
  });

  it('supports selected weekdays', () => {
    const rule = daily({ recurrence: { kind: 'WEEKDAYS', weekdays: [1, 3, 5] } });
    expect(occursOn(rule, '2026-12-14')).toBe(true); // Mon
    expect(occursOn(rule, '2026-12-15')).toBe(false); // Tue
    expect(occursOn(rule, '2026-12-16')).toBe(true); // Wed
  });

  it('counts every N days from the start date', () => {
    const rule = daily({ recurrence: { kind: 'INTERVAL', everyNDays: 3 } });
    expect(['2026-12-01', '2026-12-04', '2026-12-07'].every((d) => occursOn(rule, d))).toBe(true);
    expect(['2026-12-02', '2026-12-03', '2026-12-05'].some((d) => occursOn(rule, d))).toBe(false);
  });
});

describe('occurrencesBetween', () => {
  it('lists every dose in a window, in order, multiple times a day', () => {
    const list = occurrencesBetween(daily(), utc('2026-12-02T00:00'), utc('2026-12-03T00:00'));
    expect(list).toEqual([
      { localDate: '2026-12-02', localTime: '08:00', scheduledForUtc: '2026-12-02T02:00:00.000Z' },
      { localDate: '2026-12-02', localTime: '20:00', scheduledForUtc: '2026-12-02T14:00:00.000Z' },
    ]);
  });

  it('includes the start of the window and excludes the end', () => {
    const rule = daily({ times: ['08:00'] });
    const dose = new Date('2026-12-02T02:00:00Z');
    expect(occurrencesBetween(rule, dose, new Date(dose.getTime() + 1))).toHaveLength(1);
    expect(occurrencesBetween(rule, new Date(dose.getTime() - 1), dose)).toHaveLength(0);
  });

  it('never yields doses before the start date or after the end date', () => {
    const rule = daily({ startDate: '2026-12-05', endDate: '2026-12-06' });
    const list = occurrencesBetween(rule, utc('2026-12-01T00:00'), utc('2026-12-31T00:00'));
    expect(list.map((o) => o.localDate)).toEqual([
      '2026-12-05',
      '2026-12-05',
      '2026-12-06',
      '2026-12-06',
    ]);
  });

  it('keeps one dose per day through DST changes', () => {
    const rule = daily({
      timezone: 'America/New_York',
      times: ['02:30'],
      startDate: '2026-03-01',
    });
    const spring = occurrencesBetween(rule, utc('2026-03-07T00:00'), utc('2026-03-10T00:00'));
    expect(spring.map((o) => o.scheduledForUtc)).toEqual([
      '2026-03-07T07:30:00.000Z', // EST
      '2026-03-08T07:30:00.000Z', // gap day: 03:30 EDT
      '2026-03-09T06:30:00.000Z', // EDT
    ]);

    const fall = occurrencesBetween(
      { ...rule, times: ['01:30'] },
      utc('2026-10-31T00:00'),
      utc('2026-11-03T00:00'),
    );
    expect(fall.map((o) => o.scheduledForUtc)).toEqual([
      '2026-10-31T05:30:00.000Z', // EDT
      '2026-11-01T05:30:00.000Z', // repeated hour: first (EDT)
      '2026-11-02T06:30:00.000Z', // EST
    ]);
  });

  it('drops a time that collides with another after a DST shift', () => {
    const rule = daily({
      timezone: 'America/New_York',
      times: ['02:30', '03:30'],
      startDate: '2026-03-08',
      endDate: '2026-03-08',
    });
    const list = occurrencesBetween(rule, utc('2026-03-08T00:00'), utc('2026-03-09T00:00'));
    expect(list).toHaveLength(1);
  });
});

describe('nextOccurrence', () => {
  it('finds the next dose from now', () => {
    const next = nextOccurrence(daily(), new Date('2026-12-15T03:00:00Z')); // 09:00 Dhaka
    expect(next).toMatchObject({ localDate: '2026-12-15', localTime: '20:00' });
  });

  it('skips ahead to the next selected weekday or interval day', () => {
    const weekly = daily({ times: ['08:00'], recurrence: { kind: 'WEEKDAYS', weekdays: [1] } });
    expect(nextOccurrence(weekly, utc('2026-12-15T00:00'))?.localDate).toBe('2026-12-21');

    const every10 = daily({ times: ['08:00'], recurrence: { kind: 'INTERVAL', everyNDays: 10 } });
    expect(nextOccurrence(every10, utc('2026-12-02T00:00'))?.localDate).toBe('2026-12-11');
  });

  it('starts at the start date when it is in the future', () => {
    const rule = daily({ startDate: '2027-02-01' });
    expect(nextOccurrence(rule, utc('2026-12-15T00:00'))?.localDate).toBe('2027-02-01');
  });

  it('returns null once the schedule has ended', () => {
    const rule = daily({ endDate: '2026-12-10' });
    expect(nextOccurrence(rule, utc('2026-12-11T00:00'))).toBeNull();
  });
});

describe('schedule schema', () => {
  it('sorts and de-duplicates times and weekdays', () => {
    const parsed = createScheduleSchema.parse({
      timezone: 'Asia/Dhaka',
      times: ['20:00', '08:00', '08:00'],
      recurrence: { kind: 'WEEKDAYS', weekdays: [5, 1, 1] },
      startDate: '2026-12-15',
    });
    expect(parsed.times).toEqual(['08:00', '20:00']);
    expect(parsed.recurrence).toEqual({ kind: 'WEEKDAYS', weekdays: [1, 5] });
  });

  it('rejects unknown timezones, bad times and backwards date ranges', () => {
    const result = createScheduleSchema.safeParse({
      timezone: 'Mars/Olympus',
      times: ['25:00'],
      recurrence: { kind: 'INTERVAL', everyNDays: 1 },
      startDate: '2026-12-15',
      endDate: '2026-12-01',
    });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((i) => i.path.join('.'));
    expect(paths).toEqual(expect.arrayContaining(['timezone', 'times.0', 'recurrence.everyNDays']));
  });

  it('describes recurrences for people', () => {
    expect(describeRecurrence({ kind: 'DAILY' })).toBe('Every day');
    expect(describeRecurrence({ kind: 'WEEKDAYS', weekdays: [1, 2, 3, 4, 5] })).toBe('Weekdays');
    expect(describeRecurrence({ kind: 'WEEKDAYS', weekdays: [3, 1] })).toBe('Mon, Wed');
    expect(describeRecurrence({ kind: 'INTERVAL', everyNDays: 3 })).toBe('Every 3 days');
  });
});

describe('nextDoseWithin', () => {
  const rule = daily({ times: ['08:00'], recurrence: { kind: 'INTERVAL', everyNDays: 3 } });

  it('clips to the medication dates without shifting the rhythm', () => {
    const next = nextDoseWithin(
      rule,
      { startDate: '2026-12-05', endDate: null },
      utc('2026-12-01T00:00'),
    );
    // Rhythm from 1 Dec: 1, 4, 7 … → first inside the medication range is 7 Dec.
    expect(next?.localDate).toBe('2026-12-07');
  });

  it('returns null after the medication ends', () => {
    const med = { startDate: '2026-12-01', endDate: '2026-12-05' };
    expect(nextDoseWithin(rule, med, utc('2026-12-05T00:00'))).toBeNull();
  });
});
