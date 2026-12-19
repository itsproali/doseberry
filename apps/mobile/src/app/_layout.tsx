import { DarkTheme, DefaultTheme, router, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';

import { Fonts } from '@/constants/theme';
import { loadThemePreference } from '@/features/appearance/theme-preference';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { ActiveHouseholdProvider } from '@/features/households/active-household';
import { pendingInvite } from '@/features/households/invitations-api';
import { RemindersProvider } from '@/features/reminders/reminders-provider';
import { useNotificationResponses } from '@/features/reminders/use-notification-responses';
import { SyncProvider } from '@/features/sync/sync-provider';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { persistOptions, queryClient } from '@/lib/query-client';
import { initCrashReporting } from '@/lib/telemetry/crash-reporting';
import { loadTelemetryPreference } from '@/lib/telemetry/telemetry';

// Keep the native splash screen up until the stored session has been checked.
SplashScreen.preventAutoHideAsync();
initCrashReporting();
void loadTelemetryPreference();
void loadThemePreference();

export default function RootLayout() {
  const scheme = useColorScheme();
  const theme = useTheme();
  const navTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.primary,
        background: theme.background,
        card: theme.background,
        text: theme.text,
        border: theme.border,
        notification: theme.primary,
      },
    };
  }, [scheme, theme]);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <SessionProvider>
          <SplashScreenController />
          <RootNavigator />
        </SessionProvider>
      </PersistQueryClientProvider>
    </ThemeProvider>
  );
}

function SplashScreenController() {
  const { status } = useSession();
  // Hide after the first real screen has been committed, so sign-in never flashes by.
  useEffect(() => {
    if (status === 'loading') return;
    const frame = requestAnimationFrame(() => SplashScreen.hide());
    return () => cancelAnimationFrame(frame);
  }, [status]);
  return null;
}

function RootNavigator() {
  const { status } = useSession();
  const isSignedIn = status === 'signedIn';

  // An invite opened while signed out picks up right after signing in.
  useEffect(() => {
    if (!isSignedIn) return;
    void pendingInvite.take().then((token) => {
      if (token) router.push({ pathname: '/invite/[token]', params: { token } });
    });
  }, [isSignedIn]);

  useNotificationResponses(isSignedIn);

  // Until the stored session is read, render nothing (the splash is up): mounting the stack
  // now would open sign-in first and then jump to Today.
  if (status === 'loading') return null;

  return (
    <ActiveHouseholdProvider enabled={isSignedIn}>
      <SyncProvider>
        <RemindersProvider>
          <Stack
            screenOptions={{
              headerShadowVisible: false,
              // Android 13+'s default push is a slow 450 ms zoom; this slide uses the system's
              // short animation time (~200 ms). iOS keeps its native push.
              animation: Platform.OS === 'android' ? 'ios_from_right' : 'default',
              // Android too (iOS 26 already is): the screen's glow runs behind the header
              // instead of a solid bar. Content starts below it via useHeaderInset.
              headerTransparent: { android: true },
              // iOS: chevron only, never the previous route's name (e.g. "(tabs)").
              headerBackButtonDisplayMode: 'minimal',
              headerTitleStyle: { fontFamily: Fonts.display, fontWeight: 600 },
            }}>
            <Stack.Protected guard={!isSignedIn}>
              <Stack.Screen name="sign-in" options={{ headerShown: false }} />
              <Stack.Screen
                name="forgot-password"
                options={{ title: 'Reset password', presentation: 'modal' }}
              />
            </Stack.Protected>

            <Stack.Protected guard={isSignedIn}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="pet/[petId]/index" options={{ title: '' }} />
              <Stack.Screen
                name="pet/new"
                options={{ title: 'Add a pet', presentation: 'modal' }}
              />
              <Stack.Screen
                name="pet/[petId]/edit"
                options={{ title: 'Edit pet', presentation: 'modal' }}
              />
              <Stack.Screen name="medication/[medicationId]/index" options={{ title: '' }} />
              <Stack.Screen
                name="medication/new"
                options={{ title: 'Add a medication', presentation: 'modal' }}
              />
              <Stack.Screen
                name="medication/[medicationId]/edit"
                options={{ title: 'Edit medication', presentation: 'modal' }}
              />
              <Stack.Screen
                name="schedule/new"
                options={{ title: 'Reminder times', presentation: 'modal' }}
              />
              <Stack.Screen
                name="schedule/[scheduleId]/edit"
                options={{ title: 'Edit reminder times', presentation: 'modal' }}
              />
              {/* Notification taps deep-link here (PRD §9). */}
              <Stack.Screen
                name="dose/[occurrenceId]"
                options={{ title: 'Dose', presentation: 'modal' }}
              />
              <Stack.Screen
                name="reminders"
                options={{ title: 'Reminders', presentation: 'modal' }}
              />
              <Stack.Screen name="pet/[petId]/history" options={{ title: 'Doses' }} />
              <Stack.Screen name="sync" options={{ title: 'Sync', presentation: 'modal' }} />
              <Stack.Screen name="join" options={{ title: 'Join', presentation: 'modal' }} />
              <Stack.Screen name="settings" options={{ title: 'Settings' }} />
              <Stack.Screen
                name="verify-email"
                options={{ title: 'Verify email', presentation: 'modal' }}
              />
              <Stack.Screen
                name="account/delete"
                options={{ title: 'Delete account', presentation: 'modal' }}
              />
            </Stack.Protected>

            {/* Invite links open signed in or out (PRD §8). */}
            <Stack.Screen
              name="invite/[token]"
              options={{ title: 'Invite', presentation: 'modal' }}
            />
          </Stack>
        </RemindersProvider>
      </SyncProvider>
    </ActiveHouseholdProvider>
  );
}
