import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  type PropsWithChildren,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import { useSession } from '@/features/auth/session-provider';
import { useDosesWindow } from '@/features/doses/doses-api';
import { useActiveHousehold } from '@/features/households/active-household';
import { useDoseQueue } from '@/features/sync/dose-queue';
import { deviceTimeZone } from '@/lib/format-date';
import { analytics } from '@/lib/telemetry/analytics';

import {
  clearAllReminders,
  dismissLogged,
  getPermission,
  HORIZON_DAYS,
  type Permission,
  requestPermission,
  scheduleReminders,
} from './notifications';

const GENERIC_KEY = 'doseberry.reminders.genericText';
/** Set once the app has shown the system prompt by itself, so it never nags at launch. */
const AUTO_ASKED_KEY = 'doseberry.reminders.autoAsked';
const HOUR_MS = 3_600_000;

type Reminders = {
  /** Null until the first check. */
  permission: Permission | null;
  /** Lock-screen-safe wording without pet or medication names. */
  generic: boolean;
  setGeneric: (value: boolean) => void;
  request: () => Promise<Permission>;
  /** Reminders currently scheduled on this phone, once known. */
  scheduledCount: number | null;
  /** Set when scheduling failed; the in-app list still works. */
  syncError: boolean;
};

const Context = createContext<Reminders | null>(null);

/** The window reminders are built from: a little of the past (to clear logged ones) + the horizon. */
function horizon(anchorMs: number) {
  return {
    from: new Date(anchorMs - 12 * HOUR_MS).toISOString(),
    to: new Date(anchorMs + HORIZON_DAYS * 24 * HOUR_MS).toISOString(),
  };
}
const currentHour = () => Math.floor(Date.now() / HOUR_MS) * HOUR_MS;

/**
 * Keeps this phone's reminders in step with the household's schedules (PRD §9): rebuilt at
 * launch, when the app comes back to the foreground, after edits or logging (any doses query
 * refresh), when the timezone or permission changes, and hourly to roll the horizon forward.
 * Android re-arms scheduled alarms itself after a reboot.
 */
export function RemindersProvider({ children }: PropsWithChildren) {
  const { status } = useSession();
  const enabled = status === 'signedIn';
  const { household } = useActiveHousehold();
  const [permission, setPermission] = useState<Permission | null>(null);
  const [generic, setGenericState] = useState(false);
  const [anchor, setAnchor] = useState(currentHour);
  const [timeZone, setTimeZone] = useState(deviceTimeZone);
  const [scheduledCount, setScheduledCount] = useState<number | null>(null);
  const [syncError, setSyncError] = useState(false);

  const granted = enabled && permission?.state === 'granted';
  const window = useMemo(() => horizon(anchor), [anchor]);
  const doses = useDosesWindow(granted ? household?.id : undefined, window.from, window.to);
  const { refetch } = doses;
  // Doses reported on this phone but not yet synced don't need a reminder.
  const doseQueue = useDoseQueue();
  const { data, logged } = useMemo(() => {
    const reported = new Set(doseQueue.map((e) => e.occurrenceKey));
    for (const d of doses.data ?? []) if (d.event) reported.add(d.key);
    return {
      data: doses.data?.filter((d) => !reported.has(d.key)),
      logged: reported,
    };
  }, [doses.data, doseQueue]);

  useEffect(() => {
    SecureStore.getItemAsync(GENERIC_KEY)
      .then((v) => setGenericState(v === 'true'))
      .catch(() => {});
    getPermission()
      .then(setPermission)
      .catch(() => {});
  }, []);

  const request = useCallback(async () => {
    const next = await requestPermission();
    analytics.track('notification_permission_result', {
      result: next.state === 'granted' ? 'granted' : next.canAskAgain ? 'denied' : 'blocked',
    });
    setPermission(next);
    return next;
  }, []);

  // Ask once by ourselves on the first signed-in launch: few people find the switch in
  // Settings. After that, the Today card and Reminders screen offer it again.
  const autoAsked = useRef(false);
  useEffect(() => {
    if (!enabled || permission?.state !== 'undetermined' || autoAsked.current) return;
    autoAsked.current = true;
    void (async () => {
      const asked = await SecureStore.getItemAsync(AUTO_ASKED_KEY).catch(() => null);
      if (asked) return;
      await SecureStore.setItemAsync(AUTO_ASKED_KEY, 'true').catch(() => {});
      await request().catch(() => {});
    })();
  }, [enabled, permission?.state, request]);

  // Coming back to the app: permission, timezone or time may all have changed.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      getPermission()
        .then(setPermission)
        .catch(() => {});
      setTimeZone(deviceTimeZone());
      setAnchor(currentHour());
      if (granted) void refetch();
    });
    const tick = setInterval(() => setAnchor(currentHour()), HOUR_MS);
    return () => {
      sub.remove();
      clearInterval(tick);
    };
  }, [granted, refetch]);

  // One rebuild at a time, in order.
  const queue = useRef(Promise.resolve());
  const run = useCallback((job: () => Promise<void>) => {
    queue.current = queue.current.then(job).catch(() => setSyncError(true));
  }, []);

  useEffect(() => {
    if (status === 'signedOut') {
      run(async () => {
        await clearAllReminders();
        setScheduledCount(null);
      });
      return;
    }
    if (!enabled || !permission) return;
    if (permission.state !== 'granted') {
      // Denied: keep the schedules, show due doses in-app, and don't leave alarms behind.
      run(async () => {
        await clearAllReminders();
        setScheduledCount(0);
      });
      return;
    }
    if (!data) return;
    run(async () => {
      setScheduledCount(await scheduleReminders(data, { generic }));
      await dismissLogged(logged);
      setSyncError(false);
    });
  }, [status, enabled, permission, data, logged, generic, timeZone, run]);

  const value = useMemo<Reminders>(
    () => ({
      permission,
      generic,
      setGeneric: (v) => {
        setGenericState(v);
        SecureStore.setItemAsync(GENERIC_KEY, String(v)).catch(() => {});
      },
      request,
      scheduledCount,
      syncError: syncError || !!doses.error,
    }),
    [permission, generic, request, scheduledCount, syncError, doses.error],
  );

  return <Context value={value}>{children}</Context>;
}

export function useReminders(): Reminders {
  const value = use(Context);
  if (!value) throw new Error('useReminders must be used inside RemindersProvider');
  return value;
}
