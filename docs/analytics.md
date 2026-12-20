# Analytics and metrics (M19)

## Ownership and retention (PRD §15)

| What                               | Where              | Owner                                   | Kept                                                                            |
| ---------------------------------- | ------------------ | --------------------------------------- | ------------------------------------------------------------------------------- |
| App usage events and crash reports | PostHog (US cloud) | Doseberry owner (`doseberry@mdali.dev`) | 12 months, then deleted (PostHog retention setting; matches the privacy policy) |
| Website visits                     | Google Analytics 4 | Same                                    | Set GA4 data retention to 14 months or less; only after cookie consent          |
| Server logs                        | Render             | Same                                    | Render's default; no pet, medication, note or email content is logged           |

Only the events in `packages/shared/src/analytics.ts` can leave the phone, with enum, boolean or
count properties. Events use a pseudonymous account id. A person's PostHog data can be deleted
on request (PostHog → Persons → delete) as part of an account deletion request.

## Funnels to build in PostHog

Each is a PostHog **Funnel** insight, counted per person, conversion window 7 days unless noted.

1. **Activation:** `account_created` → `pet_created` → `medication_created` → `schedule_created`
   → `notification_permission_result` (result = granted). This is also the M20 onboarding
   drop-off per step.
2. **First dose:** `schedule_created` → `dose_status_recorded` (correction = false), window 3 days.
3. **Caregivers:** `caregiver_invite_sent` → `caregiver_invite_accepted` →
   `dose_status_recorded` (role = CAREGIVER), window 14 days.

## Dashboard "Doseberry health"

| Insight                   | Type           | Definition                                                                                                    |
| ------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------- |
| Activation funnel         | Funnel         | Funnel 1                                                                                                      |
| Week 1 / week 4 retention | Retention      | First event `schedule_created`, returning event `dose_status_recorded`, weekly                                |
| Weekly logging            | Trend          | Unique persons with `dose_status_recorded`, weekly                                                            |
| Notification permission   | Trend          | `notification_permission_result` broken down by `result`                                                      |
| Reminder health           | Trend          | `reminder_schedule_failed` by `reason`, `notification_permission_lost`, `reminders_rebuilt`                   |
| Sync errors               | Trend          | `dose_event_sync_failed` by `reason` vs `dose_event_sync_succeeded`                                           |
| Refused reports           | Trend          | `dose_event_sync_failed` with reason = rejected (the server refused the report, e.g. a conflicting duplicate) |
| Crash-free sessions       | Error tracking | PostHog Error tracking overview, release builds only                                                          |

Household-level retention needs a household group; for now retention is per person.

## Targets

Set numeric targets after the first two weeks of real users (roadmap M19), from the baseline
these insights show.
