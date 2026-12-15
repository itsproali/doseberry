import { router } from 'expo-router';
import { useNetworkState } from 'expo-network';
import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { useDoseQueue } from './dose-queue';

/** Offline / waiting / failed, as one small pill. Hidden when everything is synced. */
export function SyncStatus() {
  const theme = useTheme();
  const queue = useDoseQueue();
  const network = useNetworkState();
  const failed = queue.filter((e) => e.state === 'failed').length;
  const pending = queue.length - failed;
  const offline = network.isConnected === false;

  let pill: { icon: IconName; label: string; fg: ThemeColor; bg: ThemeColor } | null = null;
  if (failed)
    pill = { icon: 'alert', label: `${failed} not synced`, fg: 'danger', bg: 'dangerSoft' };
  else if (pending)
    pill = {
      icon: 'cloudUpload',
      label: `${pending} on this phone`,
      fg: 'warning',
      bg: 'warningSoft',
    };
  else if (offline)
    pill = { icon: 'cloudOff', label: 'Offline', fg: 'textSecondary', bg: 'surfaceMuted' };
  if (!pill) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${pill.label}. Sync details`}
      hitSlop={8}
      onPress={() => router.push('/sync')}
      style={[styles.pill, { backgroundColor: theme[pill.bg] }]}>
      <Icon name={pill.icon} size={16} color={pill.fg} />
      <ThemedText type="caption" themeColor={pill.fg} style={styles.label}>
        {pill.label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one + 2,
    borderRadius: Radius.pill,
  },
  label: { fontWeight: 600 },
});
