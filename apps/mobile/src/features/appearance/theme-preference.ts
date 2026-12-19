import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Appearance } from 'react-native';

/** "system" follows the phone; light and dark override it for this app only. */
export type ThemePreference = 'system' | 'light' | 'dark';

const KEY = 'doseberry.theme';
const listeners = new Set<(value: ThemePreference) => void>();
let current: ThemePreference = 'system';

function apply(value: ThemePreference) {
  Appearance.setColorScheme(value === 'system' ? 'auto' : value);
}

/** Restores the saved choice at launch. Default: follow the phone. */
export async function loadThemePreference(): Promise<void> {
  const saved = await SecureStore.getItemAsync(KEY).catch(() => null);
  if (saved === 'light' || saved === 'dark') {
    current = saved;
    apply(saved);
  }
}

export function setThemePreference(value: ThemePreference): void {
  current = value;
  apply(value);
  listeners.forEach((l) => l(value));
  void (value === 'system'
    ? SecureStore.deleteItemAsync(KEY)
    : SecureStore.setItemAsync(KEY, value));
}

export function useThemePreference(): ThemePreference {
  const [value, setValue] = useState(current);
  useEffect(() => {
    listeners.add(setValue);
    return () => {
      listeners.delete(setValue);
    };
  }, []);
  return value;
}
