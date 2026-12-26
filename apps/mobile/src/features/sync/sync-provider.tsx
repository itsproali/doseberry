import type { DoseDetail, DoseEvent, DoseItem, SyncChanges } from '@doseberry/shared';
import { onlineManager, useQueryClient } from '@tanstack/react-query';
import { useNetworkState } from 'expo-network';
import { type PropsWithChildren, useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { doseKeys } from '@/features/doses/doses-api';
import { useActiveHousehold } from '@/features/households/active-household';
import { householdKeys } from '@/features/households/households-api';
import { medicationKeys } from '@/features/medications/medications-api';
import { ApiError } from '@/lib/api-client';
import { clearQueryCache } from '@/lib/query-client';
import { secureKv, wipeSecureDb } from '@/lib/secure-db';

import {
  flushQueue,
  loadQueue,
  nextHoldEnd,
  type QueuedDose,
  resetQueue,
  useDoseQueue,
} from './dose-queue';
import { markSynced, resetSyncHealth } from './sync-health';

const POLL_MS = 60_000;
const RETRY_MS = 30_000;
const cursorKey = (householdId: string) => `doseberry.syncCursor.${householdId}`;

/**
 * Keeps this phone in step with the server (PRD §13): sends queued dose reports whenever
 * there's a chance they'll get through, and pulls other people's changes with
 * GET /sync/changes so caregivers see each other's logging within a minute.
 */
export function SyncProvider({ children }: PropsWithChildren) {
  const { status, authRequest } = useSession();
  const { household } = useActiveHousehold();
  const client = useQueryClient();
  const queue = useDoseQueue();
  const network = useNetworkState();
  const signedIn = status === 'signedIn';
  const online = network.isConnected !== false;
  const pending = queue.filter((e) => e.state === 'pending').length;

  // Signing out wipes the encrypted cache and queue: nothing stays for the next account.
  useEffect(() => {
    if (status === 'signedOut') {
      resetQueue();
      resetSyncHealth();
      void clearQueryCache().catch(() => {});
      void wipeSecureDb().catch(() => {});
    }
    if (status === 'signedIn') void loadQueue();
  }, [status]);

  // A sent report becomes the cached dose's event before it leaves the queue. Otherwise the
  // dose shows as not reported until the refetch lands, and Today blinks: given, due, given.
  const applySent = useCallback(
    async (entry: QueuedDose, event: DoseEvent) => {
      // A refetch that started before the server had this event would bring the old state back.
      await client.cancelQueries({ queryKey: doseKeys.all });
      client.setQueriesData<DoseItem[]>({ queryKey: doseKeys.windows }, (items) =>
        items?.map((d) => (d.key === entry.occurrenceKey ? { ...d, event } : d)),
      );
      client.setQueryData<DoseDetail>(doseKeys.detail(entry.occurrenceKey), (d) =>
        d
          ? {
              ...d,
              event,
              history: d.history.some((e) => e.id === event.id) ? d.history : [...d.history, event],
            }
          : d,
      );
    },
    [client],
  );

  const flush = useCallback(async () => {
    if (!signedIn) return;
    const { sent } = await flushQueue(authRequest, applySent);
    if (sent > 0) {
      markSynced();
      await client.invalidateQueries({ queryKey: doseKeys.all });
    }
  }, [signedIn, authRequest, client, applySent]);

  // New report, reconnect or sign-in: try now; while anything waits, retry every 30 s.
  useEffect(() => {
    if (!signedIn || !online || pending === 0) return;
    void flush();
    const id = setInterval(() => void flush(), RETRY_MS);
    return () => clearInterval(id);
  }, [signedIn, online, pending, flush]);

  // A report held for Undo goes out as soon as its window ends, not at the next 30 s retry.
  const holdEnd = nextHoldEnd(queue);
  useEffect(() => {
    if (!signedIn || !online || holdEnd === null) return;
    const id = setTimeout(() => void flush(), Math.max(0, holdEnd - Date.now()) + 50);
    return () => clearTimeout(id);
  }, [signedIn, online, holdEnd, flush]);

  const cursor = useRef<{ householdId: string; value: string | null } | null>(null);

  const pull = useCallback(async () => {
    if (!signedIn || !household || !onlineManager.isOnline()) return;
    const householdId = household.id;
    if (cursor.current?.householdId !== householdId) {
      const saved = await secureKv.getItem(cursorKey(householdId)).catch(() => null);
      cursor.current = { householdId, value: saved };
    }
    try {
      const qs = new URLSearchParams({ householdId });
      if (cursor.current.value) qs.set('cursor', cursor.current.value);
      const changes = await authRequest<SyncChanges>(`/sync/changes?${qs}`);
      markSynced();
      // First sync on this phone: the cache is already fresh from normal loading.
      const first = !cursor.current.value;
      cursor.current = { householdId, value: changes.cursor };
      void secureKv.setItem(cursorKey(householdId), changes.cursor).catch(() => {});
      if (first) return;
      if (changes.reset) {
        await client.invalidateQueries();
        return;
      }
      const stale: (readonly string[])[] = [];
      if (changes.household) stale.push(householdKeys.all);
      if (changes.pets.length) stale.push(['pets'], doseKeys.all);
      if (changes.medications.length) stale.push(medicationKeys.all, ['schedules'], doseKeys.all);
      if (changes.doseEvents.length) stale.push(doseKeys.all);
      await Promise.all(stale.map((queryKey) => client.invalidateQueries({ queryKey })));
    } catch (err) {
      // Removed from the household: refresh memberships so the app moves on.
      if (err instanceof ApiError && err.status === 404) {
        await client.invalidateQueries({ queryKey: householdKeys.all });
      }
    }
  }, [signedIn, household, authRequest, client]);

  useEffect(() => {
    if (!signedIn || !online) return;
    void pull();
    const id = setInterval(() => void pull(), POLL_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      void pull();
      void flush();
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [signedIn, online, pull, flush]);

  return children;
}
