import { z } from 'zod';

import type { DoseEvent } from './doses';
import type { HouseholdSummary } from './households';
import type { Medication } from './medications';
import type { Pet } from './pets';

export const syncQuerySchema = z.object({
  householdId: z.uuid(),
  cursor: z.string().max(200).optional(),
});

/**
 * GET /v1/sync/changes: what changed in a household since `cursor` (PRD §13).
 * `reset: true` means "too much changed (or first sync): refetch everything".
 * Changes can repeat across calls; applying them twice is harmless.
 */
export type SyncChanges = {
  cursor: string;
  reset: boolean;
  household: HouseholdSummary | null;
  pets: Pet[];
  medications: Medication[];
  doseEvents: DoseEvent[];
};
