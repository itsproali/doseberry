/**
 * Local dose reminders (PRD §9). The in-app due state stays the source of truth: these are
 * best-effort nudges scheduled on this phone only, rebuilt from the server's doses whenever
 * anything that affects them changes.
 */
import type { DoseItem } from '@doseberry/shared';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { formatTime } from '@/lib/format-date';

export const CHANNEL_ID = 'dose-reminders';
/** Category and action ids avoid ":" and "-" (expo-notifications). */
export const CATEGORY_ID = 'dose_reminder';
export const ACTION_GIVEN = 'given';
export const ACTION_SKIP = 'skip';

/** How far ahead reminders are scheduled; refreshed at launch, on resume and after edits. */
export const HORIZON_DAYS = 7;
/** Stays well inside platform limits on pending alarms (iOS allows 64). */
export const MAX_SCHEDULED = 48;

export type ReminderData = { key: string; url: string };

export function reminderData(value: unknown): ReminderData | null {
  if (!value || typeof value !== 'object') return null;
  const { key, url } = value as Record<string, unknown>;
  return typeof key === 'string' && typeof url === 'string' ? { key, url } : null;
}

// Show reminders while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let setupDone: Promise<void> | null = null;

/**
 * Channel and Given/Skip actions. Android 13+ only shows the permission prompt once a channel
 * exists, so this runs before asking. Actions open the app, which records the outcome and
 * shows the dose: nothing is logged without the app confirming it on screen.
 */
export function ensureNotificationSetup(): Promise<void> {
  setupDone ??= (async () => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Dose reminders',
        description: 'A nudge when a pet’s medication is due',
        // Re-exported through `export *`, which import/namespace can't follow; tsc checks it.
        // eslint-disable-next-line import/namespace
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 150, 250],
      });
    }
    await Notifications.setNotificationCategoryAsync(CATEGORY_ID, [
      { identifier: ACTION_GIVEN, buttonTitle: 'Given', options: { opensAppToForeground: true } },
      { identifier: ACTION_SKIP, buttonTitle: 'Skip', options: { opensAppToForeground: true } },
    ]);
  })().catch((err: unknown) => {
    setupDone = null;
    throw err;
  });
  return setupDone;
}

export type PermissionState = 'granted' | 'denied' | 'undetermined';

export type Permission = { state: PermissionState; canAskAgain: boolean };

/**
 * Android reports "denied" before it has ever asked, so "denied" here means the system
 * won't show the prompt again: only phone settings can turn reminders on.
 */
const toPermission = (p: Notifications.NotificationPermissionsStatus): Permission => ({
  state: p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied',
  canAskAgain: p.canAskAgain,
});

export async function getPermission(): Promise<Permission> {
  return toPermission(await Notifications.getPermissionsAsync());
}

export async function requestPermission(): Promise<Permission> {
  await ensureNotificationSetup();
  return toPermission(await Notifications.requestPermissionsAsync());
}

/**
 * Whether reminders can fire at the exact minute. Android 14+ denies this to new installs until
 * the person allows "Alarms & reminders"; without it the system may deliver late. Always true on iOS.
 */
export async function canFireOnTime(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return (await Notifications.getExactAlarmPermissionsAsync()).granted;
}

/** Opens Android's "Alarms & reminders" page for the app; resolves when the person comes back. */
export async function requestOnTime(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return (await Notifications.requestExactAlarmPermissionsAsync()).granted;
}

/** Lock-screen-safe wording leaves out pet and medication names (PRD §9, §14). */
function contentFor(dose: DoseItem, generic: boolean) {
  if (generic) {
    return { title: 'Dose reminder', body: 'A pet medication is due. Open Doseberry to log it.' };
  }
  return {
    title: `${dose.petName} · ${dose.medicationName}`,
    body: `${formatTime(dose.localTime)} dose is due. Mark it given or skipped.`,
  };
}

/**
 * Replaces every scheduled reminder with one per upcoming, unlogged dose. Rebuilding from
 * scratch means edits, deletions and other people's logging can never leave a stale alarm.
 * Returns how many are scheduled.
 */
export async function scheduleReminders(
  doses: DoseItem[],
  { generic, now = new Date() }: { generic: boolean; now?: Date },
): Promise<number> {
  await ensureNotificationSetup();
  await Notifications.cancelAllScheduledNotificationsAsync();
  const upcoming = doses
    .filter((d) => !d.event && Date.parse(d.scheduledForUtc) > now.getTime())
    .slice(0, MAX_SCHEDULED);
  for (const dose of upcoming) {
    const data: ReminderData = { key: dose.key, url: `/dose/${dose.key}` };
    await Notifications.scheduleNotificationAsync({
      identifier: dose.key,
      content: {
        ...contentFor(dose, generic),
        data,
        categoryIdentifier: CATEGORY_ID,
        // iOS: a due dose may break through Focus (people can turn this off per app).
        interruptionLevel: 'timeSensitive',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(dose.scheduledForUtc),
        channelId: CHANNEL_ID,
        // Android: not deferred by battery savers. Falls back to best effort without the permission.
        delivery: 'alarmClock',
      },
    });
  }
  return upcoming.length;
}

/** How many reminders this phone really has pending: the check behind "Reminders on" (M21). */
export async function countScheduled(): Promise<number> {
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

/** Takes down reminders already showing for doses someone has since logged. */
export async function dismissLogged(logged: Set<string>): Promise<void> {
  if (logged.size === 0) return;
  const presented = await Notifications.getPresentedNotificationsAsync();
  await Promise.all(
    presented
      .filter((n) => {
        const data = reminderData(n.request.content.data);
        return data && logged.has(data.key);
      })
      .map((n) => Notifications.dismissNotificationAsync(n.request.identifier)),
  );
}

/** Signed out: nothing about this account should fire on this phone. */
export async function clearAllReminders(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}
