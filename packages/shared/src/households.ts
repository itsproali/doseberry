import { z } from 'zod';

import type { HouseholdRole } from './domain';

export const householdNameSchema = z
  .string()
  .trim()
  .min(1, 'Give your household a name')
  .max(60, 'Use at most 60 characters');

export const createHouseholdSchema = z.object({ name: householdNameSchema });
export type CreateHouseholdInput = z.input<typeof createHouseholdSchema>;

export const updateHouseholdSchema = z.object({ name: householdNameSchema });
export type UpdateHouseholdInput = z.input<typeof updateHouseholdSchema>;

/** Name given to the household created with a new account. */
export const DEFAULT_HOUSEHOLD_NAME = 'My household';

/** A household as seen by one member. */
export type HouseholdSummary = {
  id: string;
  name: string;
  role: HouseholdRole;
};

export type HouseholdMemberView = {
  userId: string;
  email: string;
  role: HouseholdRole;
  joinedAt: string;
};

export type HouseholdDetail = HouseholdSummary & {
  createdAt: string;
  members: HouseholdMemberView[];
};

/** Stable error codes shared by household-scoped endpoints. */
export const ACCESS_ERROR_CODES = {
  /** Missing, or not visible to you: the API never says which (PRD §11). */
  NOT_FOUND: 'NOT_FOUND',
  /** You can see it, but your role can't change it. */
  FORBIDDEN: 'FORBIDDEN',
} as const;
