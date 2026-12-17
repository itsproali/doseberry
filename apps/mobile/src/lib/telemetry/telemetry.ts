import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';

import { analytics, analyticsAvailable } from './analytics';
import { crashReporting, crashReportingAvailable, sendPendingCrash } from './crash-reporting';

/** One switch for both: "Share usage data" in Settings. On by default; stays on this phone. */
const OPT_OUT_KEY = 'doseberry.telemetry.optOut';

export const telemetryAvailable = analyticsAvailable || crashReportingAvailable;

let sharing = true;
const listeners = new Set<(on: boolean) => void>();

function apply(on: boolean) {
  sharing = on;
  analytics.setOptOut(!on);
  crashReporting.setOptOut(!on);
  listeners.forEach((l) => l(on));
}

/** Reads the saved choice once at launch, then sends a crash saved by the last run (if any). */
export async function loadTelemetryPreference(): Promise<void> {
  const value = await SecureStore.getItemAsync(OPT_OUT_KEY).catch(() => null);
  apply(value !== '1');
  await sendPendingCrash();
}

export function setTelemetrySharing(on: boolean) {
  apply(on);
  void SecureStore.setItemAsync(OPT_OUT_KEY, on ? '0' : '1').catch(() => {});
}

/** Pseudonymous: the account's random id, never the email. */
export function identifyTelemetry(userId: string | null) {
  analytics.identify(userId);
  crashReporting.identify(userId);
}

export function useTelemetrySharing(): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(sharing);
  useEffect(() => {
    listeners.add(setOn);
    return () => void listeners.delete(setOn);
  }, []);
  return [on, setTelemetrySharing];
}
