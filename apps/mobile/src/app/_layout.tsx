import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { SessionProvider, useSession } from '@/features/auth/session-provider';

// Keep the native splash screen up until the stored session has been checked.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <SessionProvider>
        <SplashScreenController />
        <RootNavigator />
      </SessionProvider>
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

  return (
    <Stack>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      </Stack.Protected>

      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="pet/[petId]" options={{ title: 'Pet' }} />
        {/* Notification taps deep-link here (PRD §9). */}
        <Stack.Screen
          name="dose/[occurrenceId]"
          options={{ title: 'Dose', presentation: 'modal' }}
        />
      </Stack.Protected>
    </Stack>
  );
}
