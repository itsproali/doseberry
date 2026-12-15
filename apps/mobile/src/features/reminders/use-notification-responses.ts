import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';

import { analytics } from '@/lib/telemetry/analytics';

import { ACTION_GIVEN, ACTION_SKIP, reminderData } from './notifications';

/** What a notification button asks the dose screen to record. */
export type DoseAction = 'GIVEN' | 'SKIPPED';

const ACTIONS: Record<string, DoseAction | undefined> = {
  [ACTION_GIVEN]: 'GIVEN',
  [ACTION_SKIP]: 'SKIPPED',
};

/**
 * Taps on a reminder (or its Given/Skip buttons) open the dose screen, which shows the
 * dose's current status. A button press is recorded there, in view, and only if nobody has
 * logged the dose yet: a stale reminder never overwrites someone else's report (PRD §9).
 * Handles both a tap that launched the app and taps while it's running.
 */
export function useNotificationResponses(enabled: boolean) {
  const handled = useRef(new Set<string>());

  useEffect(() => {
    if (!enabled) return;

    const handle = (response: Notifications.NotificationResponse) => {
      const { request, date } = response.notification;
      const id = `${request.identifier}|${date}|${response.actionIdentifier}`;
      if (handled.current.has(id)) return;
      handled.current.add(id);

      void Notifications.clearLastNotificationResponseAsync().catch(() => {});
      void Notifications.dismissNotificationAsync(request.identifier).catch(() => {});

      const data = reminderData(request.content.data);
      const action = ACTIONS[response.actionIdentifier];
      const isTap = response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER;
      if (!data || (!action && !isTap)) return;
      analytics.track('dose_reminder_opened');
      router.push({
        pathname: '/dose/[occurrenceId]',
        params: { occurrenceId: data.key, ...(action ? { action } : {}) },
      });
    };

    void Notifications.getLastNotificationResponseAsync()
      .then((response) => response && handle(response))
      .catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, [enabled]);
}
