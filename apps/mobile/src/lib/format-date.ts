import { localDateIn } from '@doseberry/shared';

/** "2021-04-02" → "2 Apr 2021" in the device locale, without time zone shifts. */
export function formatDateOnly(value: string): string {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** "2026-12-16" → "Wed 16 Dec" (no year), for nearby dates. */
export function formatShortDate(value: string): string {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** "20:00" → "8:00 PM" or "20:00", following the device's clock setting. */
export function formatTime(value: string): string {
  const [h, m] = value.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** The device's IANA timezone, e.g. "Asia/Dhaka". New schedules default to it. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Today's date on this device, "YYYY-MM-DD". */
export function todayOnDevice(): string {
  return localDateIn(new Date(), deviceTimeZone());
}
