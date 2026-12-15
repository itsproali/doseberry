import {
  type AnalyticsContext,
  type AnalyticsEvent,
  type AnalyticsProps,
  allowedAnalyticsEvent,
} from '@doseberry/shared';
import * as Application from 'expo-application';
import { AppState, Platform } from 'react-native';

/**
 * Privacy-limited product analytics (PRD §15), sent straight to PostHog's capture API: no SDK,
 * no autocapture, no screen or device tracking. Every event goes through the shared allowlist,
 * so only reviewed event names with enum/boolean/count properties ever leave the phone.
 *
 * Off unless EXPO_PUBLIC_POSTHOG_KEY is set, while signed out, and when the person turns
 * "Share usage data" off in Settings.
 */
const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = (process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com').replace(
  /\/$/,
  '',
);
const FLUSH_AT = 20;
const FLUSH_INTERVAL_MS = 30_000;
const MAX_QUEUE = 200;

export const analyticsAvailable = !!KEY;

type Queued = {
  event: AnalyticsEvent;
  properties: Record<string, unknown>;
  timestamp: string;
  distinct_id: string;
};

const context: AnalyticsContext = {
  app_version: (Application.nativeApplicationVersion ?? '0').slice(0, 20),
  platform: Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web',
};

let distinctId: string | null = null;
let optedOut = false;
let queue: Queued[] = [];
let timer: ReturnType<typeof setInterval> | null = null;

async function flush(): Promise<void> {
  if (!KEY || queue.length === 0) return;
  const batch = queue;
  queue = [];
  try {
    const res = await fetch(`${HOST}/batch/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: KEY, batch }),
    });
    if (!res.ok && res.status >= 500) queue = [...batch, ...queue].slice(-MAX_QUEUE);
  } catch {
    // Offline: keep them for the next try.
    queue = [...batch, ...queue].slice(-MAX_QUEUE);
  }
}

function start() {
  if (timer || !KEY) return;
  timer = setInterval(() => void flush(), FLUSH_INTERVAL_MS);
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') void flush();
  });
}

export const analytics = {
  /** The pseudonymous account id (a random UUID), or null when signed out. */
  identify(userId: string | null) {
    distinctId = userId;
    if (!userId) queue = [];
  },

  setOptOut(value: boolean) {
    optedOut = value;
    if (value) queue = [];
  },

  track<E extends AnalyticsEvent>(
    event: E,
    // Events without properties can omit them.
    ...[props]: Record<string, never> extends AnalyticsProps<E>
      ? [props?: AnalyticsProps<E>]
      : [props: AnalyticsProps<E>]
  ) {
    if (!KEY || optedOut || !distinctId) return;
    const allowed = allowedAnalyticsEvent(event, props);
    if (!allowed) {
      if (__DEV__) console.warn(`analytics: "${event}" dropped, not on the allowlist`);
      return;
    }
    start();
    queue.push({
      event,
      distinct_id: distinctId,
      timestamp: new Date().toISOString(),
      // No IP-based location; no person properties are ever set.
      properties: { ...allowed, ...context, $geoip_disable: true },
    });
    if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
    if (queue.length >= FLUSH_AT) void flush();
  },

  flush,
};
