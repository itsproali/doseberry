import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import type { PersistQueryClientProviderProps } from '@tanstack/react-query-persist-client';
import Constants from 'expo-constants';
import * as Network from 'expo-network';
import { AppState } from 'react-native';

import { ApiError } from '@/lib/api-client';
import { secureKv } from '@/lib/secure-db';

const DAY_MS = 86_400_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Kept long enough to be restored from the offline cache.
      gcTime: 7 * DAY_MS,
      // Don't retry what will fail again (validation, not found, forbidden).
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

// Queries pause while offline and show cached data, then refetch on reconnect.
onlineManager.setEventListener((setOnline) => {
  const sub = Network.addNetworkStateListener((state) => setOnline(state.isConnected !== false));
  return () => sub.remove();
});

// Refetch stale data when the app comes back to the foreground.
focusManager.setEventListener((setFocused) => {
  const sub = AppState.addEventListener('change', (s) => setFocused(s === 'active'));
  return () => sub.remove();
});

/** Data worth keeping offline: the household's pets, medications, schedules and doses. */
const PERSISTED_ROOTS = new Set(['households', 'pets', 'medications', 'schedules', 'doses']);

const persister = createAsyncStoragePersister({
  storage: secureKv,
  key: 'doseberry.queryCache',
  throttleTime: 2_000,
});

/** Encrypted offline cache of household data and recent history (PRD §13). */
export const persistOptions: PersistQueryClientProviderProps['persistOptions'] = {
  persister,
  maxAge: 7 * DAY_MS,
  // A new app version may change response shapes: start fresh.
  buster: Constants.expoConfig?.version ?? '0',
  dehydrateOptions: {
    shouldDehydrateQuery: (query) =>
      query.state.status === 'success' && PERSISTED_ROOTS.has(String(query.queryKey[0])),
  },
};

/** Forget every cached response, in memory and on disk. */
export async function clearQueryCache(): Promise<void> {
  queryClient.clear();
  await persister.removeClient();
}
