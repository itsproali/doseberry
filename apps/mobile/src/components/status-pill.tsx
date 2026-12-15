import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type DoseDisplayStatus = 'given' | 'skipped' | 'due' | 'overdue' | 'upcoming';

const STATUS: Record<
  DoseDisplayStatus,
  { label: string; icon: IconName; fg: ThemeColor; bg: ThemeColor; inferred?: boolean }
> = {
  given: { label: 'Given', icon: 'checkCircle', fg: 'success', bg: 'successSoft' },
  skipped: { label: 'Skipped', icon: 'skip', fg: 'textSecondary', bg: 'surfaceMuted' },
  due: { label: 'Due now', icon: 'clock', fg: 'warning', bg: 'warningSoft' },
  // Inferred, never user-confirmed (PRD §8): dashed outline, no fill.
  overdue: { label: 'Overdue', icon: 'alert', fg: 'danger', bg: 'dangerSoft', inferred: true },
  upcoming: { label: 'Upcoming', icon: 'clock', fg: 'textSecondary', bg: 'surfaceMuted' },
};

/** Dose status with colour, icon and label, so it never relies on colour alone. */
export function StatusPill({ status }: { status: DoseDisplayStatus }) {
  const theme = useTheme();
  const s = STATUS[status];
  return (
    <View
      accessibilityLabel={s.inferred ? `${s.label}, not confirmed` : s.label}
      style={[
        styles.pill,
        s.inferred
          ? { borderColor: theme[s.fg], borderStyle: 'dashed', borderWidth: 1.5 }
          : { backgroundColor: theme[s.bg] },
      ]}>
      <Icon name={s.icon} size={14} color={s.fg} />
      <ThemedText type="caption" themeColor={s.fg} style={styles.label}>
        {s.label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one,
    borderRadius: Radius.pill,
  },
  label: { fontWeight: 600 },
});
