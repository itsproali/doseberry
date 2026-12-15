import { z } from 'zod';

import { emailSchema } from './auth';

/** Caregiver invitations (PRD §8): random, single-use, expiring, stored hashed. */
export const INVITE_TTL_DAYS = 7;
/** Caregivers per household, not counting the owner. */
export const MAX_CAREGIVERS = 5;
export const MAX_PENDING_INVITES = 5;

/** 32 random bytes, base64url. */
export const inviteTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'Invalid invite link');
export const inviteTokenBodySchema = z.object({ token: inviteTokenSchema });

/** POST /households/:id/invitations. With an email, the server also sends the link by email. */
export const createInvitationSchema = z.object({ email: emailSchema.optional() }).optional();
export type CreateInvitationInput = z.input<typeof createInvitationSchema>;

/** The link a caregiver opens. Android routes the app scheme straight to the invite screen. */
export const inviteUrl = (token: string) => `doseberry://invite/${token}`;

/**
 * The link put in invite emails. Email apps don't open custom schemes, so with a hosted web
 * base the token goes in the URL fragment (never sent to a server, so never logged), and the
 * page there forwards to the app. Without one, the app scheme is used.
 */
export const inviteWebUrl = (token: string, webBase?: string) =>
  webBase ? `${webBase.replace(/\/$/, '')}/invite#${token}` : inviteUrl(token);

/** Pulls a token out of a pasted link or a bare token, or returns null. */
export function inviteTokenFrom(text: string): string | null {
  const match = /([A-Za-z0-9_-]{43})\s*$/.exec(text.trim());
  return match ? match[1] : null;
}

export type Invitation = {
  id: string;
  householdId: string;
  createdBy: { id: string; email: string };
  createdAt: string;
  expiresAt: string;
};

/** Returned once, when the invite is created: the token is never stored or shown again. */
export type CreatedInvitation = Invitation & { token: string; emailed: boolean };

export type InvitationPreview = {
  householdName: string;
  invitedBy: string;
  expiresAt: string;
};

export const INVITE_ERROR_CODES = {
  /** Unknown, expired, used or revoked: the API doesn't say which. */
  INVITE_INVALID: 'INVITE_INVALID',
  ALREADY_MEMBER: 'ALREADY_MEMBER',
  CAREGIVER_LIMIT: 'CAREGIVER_LIMIT',
  /** The owner can't be removed or leave; ownership transfer isn't in the MVP. */
  OWNER_REQUIRED: 'OWNER_REQUIRED',
} as const;
