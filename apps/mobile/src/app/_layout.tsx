import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { Fonts } from '@/constants/theme';
import { SessionProvider, useSession } from '@/features/auth/session-provider';
import { ActiveHouseholdProvider } from '@/features/households/active-household';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { queryClient } from '@/lib/query-client';

// Keep the native splash screen up until the stored session has been checked.
SplashScreen.preventAutoHideAsync();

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
      <QueryClientProvider client={queryClient}>
        <SessionProvider>
          <SplashScreenController />
          <RootNavigator />
        </SessionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

function SplashScreenController() {
  const { status } = useSession();
  if (status !== 'loading') SplashScreen.hide();
  return null;
}

function RootNavigator() {
  const { status } = useSession();
  const isSignedIn = status === 'signedIn';

  // Never show one account's cached data to the next.
  useEffect(() => {
    if (status === 'signedOut') queryClient.clear();
  }, [status]);

  return (
    <ActiveHouseholdProvider enabled={isSignedIn}>
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: Fonts.display, fontWeight: 600 },
        }}>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="sign-in" options={{ headerShown: false }} />
        </Stack.Protected>

        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="pet/[petId]/index" options={{ title: '' }} />
          <Stack.Screen name="pet/new" options={{ title: 'Add a pet', presentation: 'modal' }} />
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
        </Stack.Protected>
      </Stack>
    </ActiveHouseholdProvider>
  );
}
