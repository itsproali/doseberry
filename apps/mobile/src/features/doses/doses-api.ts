import {
  DOSE_HISTORY_PAGE_SIZE,
  type DoseDetail,
  type DoseDisplayStatus,
  type DoseHistoryPage,
  type DoseItem,
  doseDisplayStatus,
} from '@doseberry/shared';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/session-provider';
import { useActiveHousehold } from '@/features/households/active-household';
import { enqueueDose, type QueuedDose } from '@/features/sync/dose-queue';

export const doseKeys = {
  all: ['doses'] as const,
  windows: ['doses', 'window'] as const,
  window: (householdId: string, from: string, to: string) =>
    ['doses', 'window', householdId, from, to] as const,
  detail: (key: string) => ['doses', 'detail', key] as const,
  history: (scope: 'household' | 'pet', id: string) => ['doses', 'history', scope, id] as const,
};

/** Scheduled doses with `from <= time < to` across the household. */
export function useDosesWindow(householdId: string | undefined, from: string, to: string) {
  const { authRequest } = useSession();
  return useQuery({
    queryKey: doseKeys.window(householdId ?? '', from, to),
    queryFn: () =>
      authRequest<DoseItem[]>(
        `/households/${householdId}/doses?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
      ),
    enabled: !!householdId,
  });
}

export function useDose(key: string | undefined) {
  const { authRequest } = useSession();
  return useQuery({
    queryKey: doseKeys.detail(key ?? ''),
    queryFn: () => authRequest<DoseDetail>(`/doses/${encodeURIComponent(key ?? '')}`),
    enabled: !!key,
  });
}

/**
 * Reports a dose. It's stored on the phone first (encrypted) and sent by the sync engine, so
 * it works offline and survives restarts; the Idempotency-Key makes resends safe (PRD §13).
 */
export function useSubmitDose() {
  const role = useActiveHousehold().household?.role;
  return (
    request: QueuedDose['request'],
    dose: Pick<DoseItem, 'key' | 'medicationName' | 'petName'>,
    /** Hold it for the Undo window before sending. */
    undoable = false,
  ) => enqueueDose(request, dose.key, `${dose.medicationName} · ${dose.petName}`, role, undoable);
}

/** What to show for a dose, counting a report still waiting on this phone. */
export function effectiveStatus(
  dose: Pick<DoseItem, 'scheduledForUtc' | 'event'>,
  queued: QueuedDose | undefined,
  now: Date,
): DoseDisplayStatus {
  if (queued?.state === 'pending') return queued.status === 'GIVEN' ? 'given' : 'skipped';
  return doseDisplayStatus(dose, now);
}

/** History pages, newest first. */
function useHistory(path: string | null, key: readonly unknown[]) {
  const { authRequest } = useSession();
  return useInfiniteQuery({
    queryKey: key,
    enabled: !!path,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      authRequest<DoseHistoryPage>(
        `${path}?limit=${DOSE_HISTORY_PAGE_SIZE}${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
      ),
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useHouseholdHistory(householdId: string | undefined) {
  return useHistory(
    householdId ? `/households/${householdId}/history` : null,
    doseKeys.history('household', householdId ?? ''),
  );
}

export function usePetHistory(petId: string | undefined) {
  return useHistory(petId ? `/pets/${petId}/doses` : null, doseKeys.history('pet', petId ?? ''));
}
