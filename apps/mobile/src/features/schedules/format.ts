import {
  addDays,
  describeRecurrence,
  localDateIn,
  type Occurrence,
  type Schedule,
} from '@doseberry/shared';

import { deviceTimeZone, formatShortDate, formatTime } from '@/lib/format-date';

export const describeTimes = (times: string[]) => times.map(formatTime).join(', ');

/** "Every day · 8:00 AM, 8:00 PM" */
export function describeSchedule(schedule: Pick<Schedule, 'recurrence' | 'times'>): string {
  return `${describeRecurrence(schedule.recurrence)} · ${describeTimes(schedule.times)}`;
}

/** "Today, 8:00 PM", "Tomorrow, 8:00 AM" or "Wed 16 Dec, 8:00 AM", in the schedule's zone. */
export function describeOccurrence(occurrence: Occurrence, timeZone: string): string {
  const today = localDateIn(new Date(), timeZone);
  const day =
    occurrence.localDate === today
      ? 'Today'
      : occurrence.localDate === addDays(today, 1)
        ? 'Tomorrow'
        : formatShortDate(occurrence.localDate);
  return `${day}, ${formatTime(occurrence.localTime)}`;
}

/** "Asia/Dhaka" → "Asia/Dhaka (this phone)"; underscores read as spaces. */
export function describeTimeZone(timeZone: string): string {
  const name = timeZone.replaceAll('_', ' ');
  return timeZone === deviceTimeZone() ? `${name} (this phone)` : name;
}

/** The soonest next dose across schedules, with the zone it's in. */
export function soonestDose(
  schedules: Schedule[],
): { occurrence: Occurrence; timeZone: string } | null {
  let best: { occurrence: Occurrence; timeZone: string } | null = null;
  for (const s of schedules) {
    const next = s.nextOccurrence;
    if (next && (!best || next.scheduledForUtc < best.occurrence.scheduledForUtc)) {
      best = { occurrence: next, timeZone: s.timezone };
    }
  }
  return best;
}
