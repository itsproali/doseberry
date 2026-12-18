import { z } from 'zod';

import { emailSchema, oauthCredentialSchema, passwordSchema } from './auth';
import type { DoseStatus, HouseholdRole, RecurrenceKind, Species } from './domain';

/** One-time email codes (verification, password reset): 6 digits, stored as an HMAC. */
export const EMAIL_CODE_LENGTH = 6;
export const EMAIL_CODE_MAX_ATTEMPTS = 5;
/** A new code can be sent once a minute. */
export const EMAIL_CODE_COOLDOWN_SECONDS = 60;
export const VERIFY_CODE_TTL_MINUTES = 30;
export const RESET_CODE_TTL_MINUTES = 15;

export const emailCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Enter the 6-digit code');

export const verifyEmailSchema = z.object({ code: emailCodeSchema });
export type VerifyEmailInput = z.input<typeof verifyEmailSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  email: emailSchema,
  code: emailCodeSchema,
  password: passwordSchema,
});
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

/**
 * DELETE /me asks for the password again, or a fresh Apple/Google sign-in for accounts without
 * one, so a picked-up phone can't delete the account.
 */
export const deleteAccountSchema = z.union([
  z.object({ password: z.string().min(1).max(128) }),
  z.object({ oauth: oauthCredentialSchema }),
]);
export type DeleteAccountInput = z.input<typeof deleteAccountSchema>;

export const ACCOUNT_ERROR_CODES = {
  /** Wrong, expired, used or too many attempts: the API doesn't say which. */
  CODE_INVALID: 'CODE_INVALID',
  /** Asked for another code within the cooldown. */
  CODE_COOLDOWN: 'CODE_COOLDOWN',
  /** The server has no email provider configured. */
  EMAIL_UNAVAILABLE: 'EMAIL_UNAVAILABLE',
  PASSWORD_INCORRECT: 'PASSWORD_INCORRECT',
} as const;

/** Shown on dose events recorded by an account that was later deleted. */
export const DELETED_ACCOUNT_LABEL = 'Deleted account';

/** GET /me/export: the account's core data as JSON (PRD §16.13). */
export const EXPORT_FORMAT = 'doseberry-export/1';

export type AccountExport = {
  format: typeof EXPORT_FORMAT;
  exportedAt: string;
  account: { id: string; email: string; emailVerifiedAt: string | null; createdAt: string };
  households: {
    id: string;
    name: string;
    role: HouseholdRole;
    createdAt: string;
    pets: {
      id: string;
      name: string;
      species: Species;
      birthDate: string | null;
      notes: string | null;
      archivedAt: string | null;
      createdAt: string;
    }[];
    medications: {
      id: string;
      petId: string;
      name: string;
      strength: string | null;
      form: string | null;
      instructions: string;
      notes: string | null;
      startDate: string;
      endDate: string | null;
      archivedAt: string | null;
    }[];
    schedules: {
      id: string;
      medicationId: string;
      timezone: string;
      localTimes: string[];
      recurrenceKind: RecurrenceKind;
      weekdays: number[];
      everyNDays: number | null;
      startDate: string;
      endDate: string | null;
      active: boolean;
      version: number;
    }[];
    doseEvents: {
      id: string;
      medicationId: string;
      scheduleId: string | null;
      status: DoseStatus;
      scheduledForUtc: string;
      recordedAtUtc: string;
      /** Other members are not named in your export. */
      recordedByYou: boolean;
      note: string | null;
      supersedesEventId: string | null;
    }[];
  }[];
};
