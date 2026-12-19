import * as Application from 'expo-application';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { ActivityIndicator, Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { Icon } from '@/components/icon';
import { ListItem } from '@/components/list-item';
import { Screen } from '@/components/screen';
import { ThemedText } from '@/components/themed-text';
import { Gradients, Radius, Spacing } from '@/constants/theme';
import { useExportData, useMe } from '@/features/account/account-api';
import {
  setThemePreference,
  type ThemePreference,
  useThemePreference,
} from '@/features/appearance/theme-preference';
import { useSession } from '@/features/auth/session-provider';
import { useReminders } from '@/features/reminders/reminders-provider';
import { useTheme } from '@/hooks/use-theme';
import { config } from '@/lib/config';
import { errorMessage } from '@/lib/form-errors';
import { telemetryAvailable, useTelemetrySharing } from '@/lib/telemetry/telemetry';

export default function SettingsScreen() {
  const theme = useTheme();
  const { user, signOut } = useSession();
  const me = useMe();
  const { permission, generic } = useReminders();
  const [sharing, setSharing] = useTelemetrySharing();
  const exportData = useExportData();

  const verified = !!(me.data?.user.emailVerifiedAt ?? user?.emailVerifiedAt);
  const canVerify = me.data?.emailEnabled && !verified;
  const remindersOn = permission?.state === 'granted';

  return (
    <Screen underHeader>
      <Section title="Account">
        <ListItem
          leading={
            <Icon
              name={verified ? 'verified' : 'mail'}
              size={22}
              color={verified ? 'success' : 'textSecondary'}
            />
          }
          title={user?.email ?? ''}
          subtitle={verified ? 'Verified' : canVerify ? 'Tap to verify' : 'Not verified'}
          onPress={canVerify ? () => router.push('/verify-email') : undefined}
          trailing={
            canVerify ? <Icon name="chevronRight" size={20} color="textTertiary" /> : undefined
          }
        />
      </Section>

      <Section title="Reminders">
        <ListItem
          leading={<Icon name="bell" size={22} color={remindersOn ? 'success' : 'textSecondary'} />}
          title="Notifications"
          subtitle={`${remindersOn ? 'On' : 'Off'} · ${generic ? 'Names hidden' : 'Names shown'}`}
          onPress={() => router.push('/reminders')}
          trailing={<Icon name="chevronRight" size={20} color="textTertiary" />}
        />
      </Section>

      <Section title="Appearance">
        <ThemePicker />
      </Section>

      <Section title="Privacy">
        {telemetryAvailable ? (
          <View style={styles.row}>
            <Icon name="insights" size={22} color="textSecondary" />
            <View style={styles.fill}>
              <ThemedText type="bodyStrong">Share usage data</ThemedText>
              <ThemedText type="label" themeColor="textSecondary">
                Crashes and feature use · never names or notes
              </ThemedText>
            </View>
            <Switch
              accessibilityLabel="Share usage data"
              value={sharing}
              onValueChange={setSharing}
              trackColor={{ true: theme.primary, false: theme.borderStrong }}
              thumbColor={theme.surface}
            />
          </View>
        ) : null}
        <ListItem
          leading={<Icon name="download" size={22} color="textSecondary" />}
          title="Export my data"
          subtitle="JSON file"
          onPress={exportData.isPending ? undefined : () => exportData.mutate()}
          trailing={exportData.isPending ? <ActivityIndicator color={theme.primary} /> : undefined}
        />
        {exportData.error ? (
          <ThemedText type="label" themeColor="danger">
            {errorMessage(exportData.error)}
          </ThemedText>
        ) : null}
      </Section>

      <Section title="About">
        <ListItem
          leading={<Icon name="help" size={22} color="textSecondary" />}
          title="Help & support"
          onPress={() => void openBrowserAsync(`${config.siteUrl}/support`)}
        />
        <ListItem
          leading={<Icon name="privacy" size={22} color="textSecondary" />}
          title="Privacy policy"
          onPress={() => void openBrowserAsync(`${config.siteUrl}/privacy`)}
        />
        <ListItem
          leading={<Icon name="document" size={22} color="textSecondary" />}
          title="Terms"
          onPress={() => void openBrowserAsync(`${config.siteUrl}/terms`)}
        />
      </Section>

      <Button variant="outline" icon="logout" title="Sign out" onPress={signOut} />
      <Button
        variant="ghost"
        icon="delete"
        title="Delete account"
        onPress={() => router.push('/account/delete')}
      />
      <ThemedText type="caption" themeColor="textTertiary" style={styles.center}>
        Doseberry {Application.nativeApplicationVersion ?? ''}
      </ThemedText>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <ThemedText type="label" themeColor="textSecondary" style={styles.section}>
        {title}
      </ThemedText>
      <Card style={styles.card}>{children}</Card>
    </>
  );
}

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** System (default), Light or Dark, applied to this app only. */
function ThemePicker() {
  const theme = useTheme();
  const current = useThemePreference();
  return (
    <View
      style={[styles.segment, { backgroundColor: theme.surfaceMuted }]}
      accessibilityRole="radiogroup"
      accessibilityLabel="Theme">
      {THEMES.map((t) => {
        const selected = current === t.value;
        return (
          <Pressable
            key={t.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => setThemePreference(t.value)}
            style={[styles.segmentItem, selected && { backgroundImage: Gradients.brand }]}>
            <ThemedText
              type="bodyStrong"
              themeColor={selected ? undefined : 'textSecondary'}
              style={selected && styles.white}>
              {t.label}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segment: { flexDirection: 'row', padding: 4, borderRadius: Radius.pill, margin: Spacing.two },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  white: { color: '#FFFFFF' },
  fill: { flex: 1, gap: Spacing.half },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  section: { marginTop: Spacing.two },
  card: { paddingVertical: Spacing.two },
  center: { textAlign: 'center' },
});
