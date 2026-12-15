import * as Sentry from '@sentry/react-native';
import type { ComponentType } from 'react';

/**
 * Crash reporting with Sentry, off unless EXPO_PUBLIC_SENTRY_DSN is set and in release builds.
 * Kept to the crash itself (PRD §14): no breadcrumbs (they can hold screen text, URLs or logs),
 * no screenshots, no request data, no default PII; only the pseudonymous account id.
 *
 * Source-map upload (readable stack traces) is set up with the EAS build profiles in M13.
 */
const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;
export const crashReportingAvailable = !!DSN && !__DEV__;

let optedOut = false;

export function initCrashReporting() {
  if (!crashReportingAvailable) return;
  Sentry.init({
    dsn: DSN,
    sendDefaultPii: false,
    maxBreadcrumbs: 0,
    attachScreenshot: false,
    attachViewHierarchy: false,
    tracesSampleRate: 0,
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      if (optedOut) return null;
      delete event.request;
      if (event.user) event.user = { id: event.user.id };
      return event;
    },
  });
}

type Root = ComponentType<Record<string, unknown>>;

export function wrapRoot(component: Root): Root {
  return crashReportingAvailable ? Sentry.wrap(component) : component;
}

export const crashReporting = {
  identify(userId: string | null) {
    if (crashReportingAvailable) Sentry.setUser(userId ? { id: userId } : null);
  },
  setOptOut(value: boolean) {
    optedOut = value;
  },
};
