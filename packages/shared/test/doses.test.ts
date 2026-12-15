import { describe, expect, it } from 'vitest';

import { doseDisplayStatus, occurrenceKey, parseOccurrenceKey } from '../src/doses';

const SCHEDULE = '6f1c2b0e-8d4a-4c3e-9b7a-1a2b3c4d5e6f';
const AT = '2026-06-01T02:00:00.000Z';

describe('occurrence keys', () => {
  it('round-trip a schedule id and instant', () => {
    const key = occurrenceKey(SCHEDULE, AT);
    expect(key).toBe(`${SCHEDULE}.${Date.parse(AT)}`);
    expect(parseOccurrenceKey(key)).toEqual({ scheduleId: SCHEDULE, scheduledForUtc: AT });
  });

  it('reject anything else', () => {
    expect(parseOccurrenceKey('nope')).toBeNull();
    expect(parseOccurrenceKey(`${SCHEDULE}.`)).toBeNull();
    expect(parseOccurrenceKey(`${SCHEDULE}.12x`)).toBeNull();
  });
});

describe('doseDisplayStatus', () => {
  const dose = (event: null | { status: 'GIVEN' | 'SKIPPED' }) =>
    ({ scheduledForUtc: AT, event }) as Parameters<typeof doseDisplayStatus>[0];
  const at = (iso: string) => new Date(iso);

  it('infers upcoming, due and overdue from the time', () => {
    expect(doseDisplayStatus(dose(null), at('2026-06-01T01:59:00Z'))).toBe('upcoming');
    expect(doseDisplayStatus(dose(null), at('2026-06-01T02:00:00Z'))).toBe('due');
    expect(doseDisplayStatus(dose(null), at('2026-06-01T02:59:00Z'))).toBe('due');
    expect(doseDisplayStatus(dose(null), at('2026-06-01T03:00:00Z'))).toBe('overdue');
  });

  it('uses the reported outcome when there is one', () => {
    expect(doseDisplayStatus(dose({ status: 'GIVEN' }), at('2026-06-02T00:00:00Z'))).toBe('given');
    expect(doseDisplayStatus(dose({ status: 'SKIPPED' }))).toBe('skipped');
  });
});
