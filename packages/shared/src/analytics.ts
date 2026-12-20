import { z } from 'zod';

/**
 * The analytics event allowlist (PRD §15). Only these events, with exactly these properties,
 * can leave the device. Properties are enums, booleans or small counts: never names, notes,
 * emails, medication details or free text (PRD §14). Anything else is dropped.
 *
 * To add an event, add it here and review that no property can carry personal data.
 */
const reason = z.enum(['offline', 'rejected', 'server', 'unknown']);

export const ANALYTICS_EVENTS = {
  account_created: z.object({ method: z.enum(['email', 'apple', 'google']).optional() }),
  pet_created: z.object({ species: z.enum(['DOG', 'CAT', 'OTHER']) }),
  medication_created: z.object({}),
  schedule_created: z.object({
    recurrence: z.enum(['DAILY', 'WEEKDAYS', 'INTERVAL']),
    times_per_day: z.number().int().min(1).max(24),
  }),
  notification_permission_result: z.object({ result: z.enum(['granted', 'denied', 'blocked']) }),
  dose_reminder_opened: z.object({}),
  /** Category only: the outcome, never the medication. */
  dose_status_recorded: z.object({
    status: z.enum(['GIVEN', 'SKIPPED']),
    correction: z.boolean(),
    /** M19: tells owner logging from caregiver logging ("first caregiver log"). */
    role: z.enum(['OWNER', 'CAREGIVER']).optional(),
  }),
  dose_event_sync_succeeded: z.object({ count: z.number().int().min(1).max(1000) }),
  dose_event_sync_failed: z.object({ reason }),
  caregiver_invite_sent: z.object({ channel: z.enum(['link', 'email']) }),
  caregiver_invite_accepted: z.object({}),
  history_viewed: z.object({ scope: z.enum(['household', 'pet']) }),
  email_verified: z.object({}),
  password_reset: z.object({}),
  data_exported: z.object({}),
  account_deletion_requested: z.object({}),
  review_prompt_shown: z.object({}),
  /** M21: reminders on this phone didn't match the household's doses. Coarse reason only. */
  reminder_schedule_failed: z.object({ reason: z.enum(['error', 'mismatch']) }),
  /** M21: notification permission was on and now isn't (turned off in phone settings). */
  notification_permission_lost: z.object({}),
  /** M21: the person used "Rebuild reminders" on the Reminders screen. */
  reminders_rebuilt: z.object({}),
} satisfies Record<string, z.ZodObject>;

export type AnalyticsEvent = keyof typeof ANALYTICS_EVENTS;
export type AnalyticsProps<E extends AnalyticsEvent> = z.input<(typeof ANALYTICS_EVENTS)[E]>;

/** Context added to every event. Coarse on purpose. */
export const analyticsContextSchema = z.object({
  app_version: z.string().max(20),
  platform: z.enum(['ios', 'android', 'web']),
});
export type AnalyticsContext = z.infer<typeof analyticsContextSchema>;

/**
 * Validates an event against the allowlist. Returns the properties to send, or null when the
 * event or any property isn't allowed (unknown keys are rejected, not silently stripped).
 */
export function allowedAnalyticsEvent(
  event: string,
  props: unknown,
): Record<string, unknown> | null {
  if (!Object.hasOwn(ANALYTICS_EVENTS, event)) return null;
  const schema = ANALYTICS_EVENTS[event as AnalyticsEvent].strict();
  const parsed = schema.safeParse(props ?? {});
  return parsed.success ? parsed.data : null;
}
