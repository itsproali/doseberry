import { z } from 'zod';

/** Requests sent from the website: account deletion without the app, or a support question. */
export const SUPPORT_REQUEST_KINDS = ['DELETION', 'SUPPORT'] as const;
export type SupportRequestKind = (typeof SUPPORT_REQUEST_KINDS)[number];
export const SUPPORT_REQUEST_STATUSES = ['OPEN', 'DONE'] as const;
export type SupportRequestStatus = (typeof SUPPORT_REQUEST_STATUSES)[number];

const email = z.string().trim().toLowerCase().pipe(z.email().max(320));

export const supportRequestSchema = z.object({
  kind: z.enum(SUPPORT_REQUEST_KINDS),
  email,
  message: z.string().trim().max(2000).optional(),
  /** Hidden form field; people leave it empty, bots fill it in. */
  website: z.string().max(0).optional(),
});
export type SupportRequestInput = z.infer<typeof supportRequestSchema>;

export const newsletterSignupSchema = z.object({
  email,
  website: z.string().max(0).optional(),
});
export type NewsletterSignupInput = z.infer<typeof newsletterSignupSchema>;

/** Feature flag keys: lowercase words joined by dots or underscores, e.g. `today.streaks`. */
export const featureFlagKeySchema = z
  .string()
  .regex(/^[a-z][a-z0-9_.]{1,63}$/, 'Use lowercase letters, digits, dots and underscores');

export const featureFlagUpdateSchema = z.object({
  enabled: z.boolean(),
  description: z.string().trim().max(200).optional(),
});
export type FeatureFlagUpdateInput = z.infer<typeof featureFlagUpdateSchema>;

export const supportRequestUpdateSchema = z.object({ status: z.enum(SUPPORT_REQUEST_STATUSES) });

/** Public: every flag that is on, as `{ key: true }`. Flags that are off or unknown are absent. */
export type FeatureFlagsResponse = Record<string, true>;

export type FeatureFlag = {
  key: string;
  enabled: boolean;
  description: string | null;
  updatedAt: string;
};

export type SupportRequestItem = {
  id: string;
  kind: SupportRequestKind;
  status: SupportRequestStatus;
  email: string;
  message: string | null;
  /** Whether an account exists for this email (helps with deletion requests). */
  hasAccount: boolean;
  createdAt: string;
  resolvedAt: string | null;
};

/** Counts only: never pet names, medications, notes or emails (PRD §14–15). */
export type AdminStats = {
  users: { total: number; verified: number; last7Days: number; last30Days: number };
  households: number;
  pets: number;
  medications: number;
  doseEventsLast7Days: number;
  openSupportRequests: number;
  generatedAt: string;
};
