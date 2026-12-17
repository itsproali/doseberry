import * as Application from 'expo-application';
import { randomUUID } from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Crash reporting through PostHog error tracking (free tier), using the same capture API as
 * analytics: no SDK, one vendor. Off unless EXPO_PUBLIC_POSTHOG_KEY is set, in release builds
 * only, and when "Share usage data" is off.
 *
 * Kept to the crash itself (PRD §14): the error type, a scrubbed and shortened message and the
 * stack frames; no breadcrumbs, screen contents or request data; only the pseudonymous account id.
 *
 * A fatal error closes the app before a request could finish, so the report is written to a file
 * first and sent on the next launch. JavaScript errors only; crashes in native code aren't caught.
 */
const KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;
const HOST = (process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://eu.i.posthog.com').replace(
  /\/$/,
  '',
);
export const crashReportingAvailable = !!KEY && !__DEV__;

const MAX_MESSAGE = 200;
const MAX_FRAMES = 50;
const PENDING_FILE = 'doseberry-pending-crash.json';

type Frame = {
  platform: 'web:javascript';
  function: string;
  filename: string;
  lineno?: number;
  colno?: number;
  in_app: boolean;
};

type CrashEvent = {
  event: '$exception';
  distinct_id: string;
  timestamp: string;
  properties: Record<string, unknown>;
};

let userId: string | null = null;
let optedOut = false;

/** Error messages can quote values: drop emails and quoted strings, keep the shape. */
export function scrubMessage(message: string): string {
  return message
    .replace(/[^\s@'"]+@[^\s@'"]+\.[^\s@'"]+/g, '<email>')
    .replace(/"[^"]*"/g, '"…"')
    .slice(0, MAX_MESSAGE);
}

/** Parses Hermes/V8 stack lines; returns frames oldest first (innermost last), as PostHog expects. */
export function parseStack(stack: string | undefined): Frame[] {
  if (!stack) return [];
  const frames: Frame[] = [];
  for (const line of stack.split('\n')) {
    const m =
      /^\s*at (.+?) \((?:address at )?(.+?):(\d+):(\d+)\)\s*$/.exec(line) ??
      /^\s*at ()(?:address at )?(.+?):(\d+):(\d+)\s*$/.exec(line);
    if (!m) continue;
    const [, fn, file, lineno, colno] = m;
    frames.push({
      platform: 'web:javascript',
      function: fn || '?',
      // Keep only the file name: bundle URLs can carry a dev machine's address.
      filename: (file ?? '?').split(/[?#]/)[0]!.split('/').pop() ?? '?',
      lineno: Number(lineno),
      colno: Number(colno),
      in_app: !file?.includes('node_modules'),
    });
    if (frames.length >= MAX_FRAMES) break;
  }
  return frames.reverse();
}

function buildEvent(error: unknown, fatal: boolean): CrashEvent {
  const err = error instanceof Error ? error : new Error(String(error));
  return {
    event: '$exception',
    // Signed out: a one-off id, so the crash isn't tied to anyone.
    distinct_id: userId ?? randomUUID(),
    timestamp: new Date().toISOString(),
    properties: {
      $exception_level: fatal ? 'fatal' : 'error',
      $exception_list: [
        {
          type: (err.name || 'Error').slice(0, 100),
          value: scrubMessage(err.message),
          mechanism: { handled: !fatal, synthetic: false },
          stacktrace: { type: 'raw', frames: parseStack(err.stack) },
        },
      ],
      app_version: (Application.nativeApplicationVersion ?? '0').slice(0, 20),
      app_build: (Application.nativeBuildVersion ?? '0').slice(0, 20),
      platform: Platform.OS,
      os_version: String(Platform.Version).slice(0, 20),
      $geoip_disable: true,
      $process_person_profile: false,
    },
  };
}

async function send(events: CrashEvent[]): Promise<boolean> {
  try {
    const res = await fetch(`${HOST}/batch/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: KEY, batch: events }),
    });
    return res.ok || res.status < 500;
  } catch {
    return false;
  }
}

function pendingFile(): File {
  return new File(Paths.document, PENDING_FILE);
}

function savePending(event: CrashEvent) {
  try {
    pendingFile().writeSync(JSON.stringify(event));
  } catch {
    // Nothing more we can do while the app is going down.
  }
}

/** Sends a crash saved by the previous launch. Call after the sharing choice has been loaded. */
export async function sendPendingCrash(): Promise<void> {
  if (!crashReportingAvailable) return;
  const file = pendingFile();
  try {
    if (!file.exists) return;
    if (optedOut) return file.delete();
    const event = JSON.parse(file.textSync()) as CrashEvent;
    if (await send([event])) file.delete();
  } catch {
    try {
      file.delete();
    } catch {
      // Ignore: a broken file is retried, then dropped, on the next launch.
    }
  }
}

export function initCrashReporting() {
  if (!crashReportingAvailable) return;
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error, isFatal) => {
    if (!optedOut) {
      const event = buildEvent(error, !!isFatal);
      if (isFatal) savePending(event);
      else void send([event]);
    }
    previous(error, isFatal);
  });
}

export const crashReporting = {
  identify(id: string | null) {
    userId = id;
  },
  setOptOut(value: boolean) {
    optedOut = value;
  },
};
