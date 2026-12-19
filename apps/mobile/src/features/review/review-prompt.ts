import type { DoseStatus } from '@doseberry/shared';
import * as SecureStore from 'expo-secure-store';
import * as StoreReview from 'expo-store-review';
import { z } from 'zod';

import { analytics } from '@/lib/telemetry/analytics';

const KEY = 'doseberry.reviewPrompt';
/** Doses in a row marked Given before we ask. */
const STREAK = 7;
/** Apple and Google cap the prompt themselves; this keeps us well under it. */
const MIN_DAYS_BETWEEN = 120;
const DAY_MS = 24 * 60 * 60 * 1000;

const stateSchema = z.object({
  streak: z.number().int().min(0),
  askedAt: z.number().nullable(),
});
type State = z.infer<typeof stateSchema>;

async function load(): Promise<State> {
  const raw = await SecureStore.getItemAsync(KEY).catch(() => null);
  const parsed = stateSchema.safeParse(raw ? JSON.parse(raw) : null);
  return parsed.success ? parsed.data : { streak: 0, askedAt: null };
}

/**
 * Counts doses marked from Today and, after a run of Given ones, shows the store's own rating
 * sheet (M15). A skip resets the run, so we never ask right after a missed or skipped dose.
 */
export async function noteDoseForReview(status: DoseStatus): Promise<void> {
  try {
    const state = await load();
    const next: State =
      status === 'GIVEN' ? { ...state, streak: state.streak + 1 } : { ...state, streak: 0 };

    const due =
      next.streak >= STREAK &&
      (next.askedAt === null || Date.now() - next.askedAt > MIN_DAYS_BETWEEN * DAY_MS);

    if (due && (await StoreReview.isAvailableAsync())) {
      // Let the "Given" tick land first: no sheet over the user's tap.
      await new Promise((resolve) => setTimeout(resolve, 1200));
      await StoreReview.requestReview();
      analytics.track('review_prompt_shown');
      next.askedAt = Date.now();
      next.streak = 0;
    }
    await SecureStore.setItemAsync(KEY, JSON.stringify(next));
  } catch {
    // Never let the rating prompt break logging a dose.
  }
}
