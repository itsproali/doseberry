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
});
