import { z } from 'zod';

import type { HouseholdRole } from './domain';

/** Emails are normalized (trimmed, lowercased) before validation and storage. */
export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(128, 'Use at most 128 characters');

export const deviceSchema = z
  .object({
    platform: z.enum(['ios', 'android', 'web']).optional(),
    /** Device model only (e.g. "Pixel 9a"); never the user-assigned device name. */
    model: z.string().max(100).optional(),
  })
  .optional();

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  device: deviceSchema,
});
export type RegisterInput = z.input<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  // Don't enforce length rules on login, so old passwords keep working if rules change.
  password: z.string().min(1).max(128),
  device: deviceSchema,
});
export type LoginInput = z.input<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).max(200),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export type AuthUser = {
  id: string;
  email: string;
  emailVerifiedAt: string | null;
};

export type AuthTokens = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
};

export type AuthResponse = { user: AuthUser; tokens: AuthTokens };

export type MeResponse = {
  user: AuthUser;
  /** Whether the server can send email (verification codes, reset codes, email invites). */
  emailEnabled: boolean;
  memberships: { householdId: string; householdName: string; role: HouseholdRole }[];
};

/** Stable error codes returned by the auth endpoints. */
export const AUTH_ERROR_CODES = {
  EMAIL_TAKEN: 'EMAIL_TAKEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  INVALID_REFRESH_TOKEN: 'INVALID_REFRESH_TOKEN',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
} as const;
