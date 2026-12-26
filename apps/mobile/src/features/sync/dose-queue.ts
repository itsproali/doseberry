/**
 * Offline dose queue (PRD §7 "Log while offline", §13). Every Given/Skip/correction is saved
 * on the phone first, with its client-generated Idempotency-Key, then sent. Delivery is
 * at-least-once: retries reuse the key, so the server never records a dose twice.
 */
import {
  type CorrectDoseEventInput,
  DOSE_ERROR_CODES,
  type DoseEvent,
  type DoseStatus,
  type RecordDoseEventInput,
} from '@doseberry/shared';
import { randomUUID } from 'expo-crypto';
import { useSyncExternalStore } from 'react';

import { ApiError } from '@/lib/api-client';
import { secureDb } from '@/lib/secure-db';
import { analytics } from '@/lib/telemetry/analytics';

export type QueuedDose = {
  /** Also the Idempotency-Key. */
  id: string;
  occurrenceKey: string;
  /** "Apoquel · Milo", for the sync screen. Stays in the encrypted store. */
  label: string;
  status: DoseStatus;
  queuedAt: string;
  request:
    | { kind: 'record'; body: RecordDoseEventInput }
    | { kind: 'correct'; eventId: string; body: CorrectDoseEventInput };
  /** pending: waiting to send. failed: the server refused it; shown until dismissed. */
  state: 'pending' | 'failed';
  error?: string;
};

type Send = <T>(
  path: string,
  options: { method: 'POST'; body: unknown; idempotencyKey: string },
) => Promise<T>;

let entries: QueuedDose[] = [];
const listeners = new Set<() => void>();
let loaded: Promise<void> | null = null;

function emit(next: QueuedDose[]) {
  entries = next;
  for (const l of listeners) l();
}

async function save(entry: QueuedDose) {
  const db = await secureDb();
  await db.runAsync(
    'INSERT INTO dose_queue (id, created_at, entry) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET entry = excluded.entry',
    entry.id,
    entry.queuedAt,
    JSON.stringify(entry),
  );
}

async function remove(id: string) {
  emit(entries.filter((e) => e.id !== id));
  await (await secureDb()).runAsync('DELETE FROM dose_queue WHERE id = ?', id);
}

/** Loads saved entries once, after a restart. */
export function loadQueue(): Promise<void> {
  loaded ??= (async () => {
    const rows = await (
      await secureDb()
    ).getAllAsync<{ entry: string }>('SELECT entry FROM dose_queue ORDER BY created_at');
    const saved = rows.map((r) => JSON.parse(r.entry) as QueuedDose);
    const known = new Set(entries.map((e) => e.id));
    emit([...saved.filter((e) => !known.has(e.id)), ...entries]);
  })().catch(() => {
    loaded = null;
  });
  return loaded;
}

/** Signed out: forget the in-memory queue (the database is wiped separately). */
export function resetQueue() {
  loaded = null;
  emit([]);
}

/** Queues a report. Resolves once it's stored on the phone, not when the server has it. */
export async function enqueueDose(
  request: QueuedDose['request'],
  occurrenceKey: string,
  label: string,
  /** Only for analytics: who logged it, by role. */
  role?: 'OWNER' | 'CAREGIVER',
): Promise<QueuedDose> {
  const entry: QueuedDose = {
    id: randomUUID(),
    occurrenceKey,
    label,
    status: request.body.status,
    queuedAt: new Date().toISOString(),
    request,
    state: 'pending',
  };
  emit([...entries, entry]);
  analytics.track('dose_status_recorded', {
    status: entry.status,
    correction: request.kind === 'correct',
    role,
  });
  // If the encrypted store is unavailable the entry still lives in memory and is sent.
  await save(entry).catch(() => {});
  return entry;
}

export async function dismissDose(id: string) {
  await remove(id);
}

/** Puts a refused entry back in line, with the same key. */
export async function retryDose(id: string) {
  const entry = entries.find((e) => e.id === id);
  if (!entry) return;
  const next: QueuedDose = { ...entry, state: 'pending', error: undefined };
  emit(entries.map((e) => (e.id === id ? next : e)));
  await save(next).catch(() => {});
}

/** Server refusals that won't change on retry. Network errors and 5xx are retried. */
function isFinal(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 429;
}

function refusal(err: ApiError): string {
  if (err.code === DOSE_ERROR_CODES.ALREADY_RECORDED || err.code === DOSE_ERROR_CODES.SUPERSEDED) {
    const by = (err.details as DoseEvent | undefined)?.recordedBy?.email;
    return by ? `Already updated by ${by}` : 'Already updated by someone else';
  }
  if (err.status === 404) return 'No longer available';
  return err.message;
}

let flushing: Promise<{ sent: number }> | null = null;

/**
 * Sends pending entries in the order they were made. Stops at the first network failure
 * (still offline); refused entries are marked failed and kept visible. `onSent` runs before a
 * sent entry leaves the queue, so the screen can show the server's event without a gap.
 */
export function flushQueue(
  send: Send,
  onSent?: (entry: QueuedDose, event: DoseEvent) => Promise<void> | void,
): Promise<{ sent: number }> {
  flushing ??= (async () => {
    await loadQueue();
    let sent = 0;
    for (const entry of entries.filter((e) => e.state === 'pending')) {
      const { request } = entry;
      try {
        const event =
          request.kind === 'record'
            ? await send<DoseEvent>('/dose-events', {
                method: 'POST',
                body: request.body,
                idempotencyKey: entry.id,
              })
            : await send<DoseEvent>(`/dose-events/${request.eventId}/corrections`, {
                method: 'POST',
                body: request.body,
                idempotencyKey: entry.id,
              });
        await onSent?.(entry, event);
        await remove(entry.id);
        sent += 1;
      } catch (err) {
        if (!isFinal(err)) break;
        analytics.track('dose_event_sync_failed', { reason: 'rejected' });
        const failed: QueuedDose = { ...entry, state: 'failed', error: refusal(err) };
        emit(entries.map((e) => (e.id === entry.id ? failed : e)));
        await save(failed).catch(() => {});
      }
    }
    if (sent > 0) analytics.track('dose_event_sync_succeeded', { count: sent });
    return { sent };
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => entries;

/** Every queued report, live. */
export function useDoseQueue(): QueuedDose[] {
  return useSyncExternalStore(subscribe, snapshot);
}

/** The newest queued report for one dose, if any. */
export function useQueuedFor(occurrenceKey: string): QueuedDose | undefined {
  return useDoseQueue().findLast((e) => e.occurrenceKey === occurrenceKey);
}
