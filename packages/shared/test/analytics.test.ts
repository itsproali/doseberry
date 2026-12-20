import { describe, expect, it } from 'vitest';

import { allowedAnalyticsEvent } from '../src/analytics';

describe('analytics allowlist', () => {
  it('passes allowed events with allowed properties', () => {
    expect(
      allowedAnalyticsEvent('dose_status_recorded', {
        status: 'GIVEN',
        correction: false,
      }),
    ).toEqual({ status: 'GIVEN', correction: false });
    expect(allowedAnalyticsEvent('account_created', undefined)).toEqual({});
  });

  it('drops unknown events', () => {
    expect(allowedAnalyticsEvent('pet_renamed', {})).toBeNull();
    expect(allowedAnalyticsEvent('toString', {})).toBeNull();
  });

  it('drops events carrying extra properties, such as names or free text', () => {
    expect(allowedAnalyticsEvent('pet_created', { species: 'DOG', name: 'Biscuit' })).toBeNull();
    expect(allowedAnalyticsEvent('medication_created', { medication: 'Apoquel' })).toBeNull();
  });

  it('drops events with values outside the allowed set', () => {
    expect(allowedAnalyticsEvent('pet_created', { species: 'Biscuit' })).toBeNull();
    expect(allowedAnalyticsEvent('dose_event_sync_failed', { reason: 'a@b.c' })).toBeNull();
  });

  it('passes the M19 and M21 events with coarse properties only', () => {
    expect(
      allowedAnalyticsEvent('dose_status_recorded', {
        status: 'SKIPPED',
        correction: false,
        role: 'CAREGIVER',
      }),
    ).toEqual({ status: 'SKIPPED', correction: false, role: 'CAREGIVER' });
    expect(allowedAnalyticsEvent('reminder_schedule_failed', { reason: 'mismatch' })).toEqual({
      reason: 'mismatch',
    });
    expect(allowedAnalyticsEvent('reminder_schedule_failed', { reason: 'Apoquel' })).toBeNull();
    expect(allowedAnalyticsEvent('notification_permission_lost', {})).toEqual({});
    expect(allowedAnalyticsEvent('reminders_rebuilt', {})).toEqual({});
  });
});
