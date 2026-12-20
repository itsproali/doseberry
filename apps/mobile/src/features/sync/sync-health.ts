import { useSyncExternalStore } from 'react';

/**
 * When this phone last heard from the server (M22). In memory only: after a restart it reads
 * "not yet" until the first pull, which happens at launch.
 */
let lastSyncedAt: number | null = null;
const listeners = new Set<() => void>();

export function markSynced(at = Date.now()) {
  lastSyncedAt = at;
  for (const listener of listeners) listener();
}

export function resetSyncHealth() {
  lastSyncedAt = null;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export function useLastSyncedAt(): number | null {
  return useSyncExternalStore(subscribe, () => lastSyncedAt);
}

/** "just now", "5 min ago", "2 h ago", or a date for anything older. */
export function describeLastSync(at: number, now = Date.now()): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
