import { addDays, type DoseActor, type DoseItem, zonedTimeToUtc } from '@doseberry/shared';
import { useEffect, useState } from 'react';

import { deviceTimeZone, formatTime, todayOnDevice } from '@/lib/format-date';

/** The current time, refreshed every `everyMs`, so due/overdue states move on by themselves. */
export function useNow(everyMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
}

/** Today on this phone as a UTC window, for GET /households/:id/doses. */
export function deviceDayWindow(today = todayOnDevice()): { from: string; to: string } {
  const zone = deviceTimeZone();
  return {
    from: zonedTimeToUtc(today, '00:00', zone).toISOString(),
    to: zonedTimeToUtc(addDays(today, 1), '00:00', zone).toISOString(),
  };
}

/** "8:00 PM", plus the schedule's zone when it isn't this phone's. */
export function describeDoseTime(dose: Pick<DoseItem, 'localTime' | 'timezone'>): string {
  const time = formatTime(dose.localTime);
  return dose.timezone === deviceTimeZone()
    ? time
    : `${time} (${dose.timezone.replaceAll('_', ' ')})`;
}

/** "You" or the member's email. */
export function describeActor(actor: DoseActor, myUserId: string | undefined): string {
  return actor.id === myUserId ? 'You' : actor.email;
}

/** An instant in this phone's time, e.g. "16 Dec, 8:04 PM". */
export function formatInstant(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}
