import { MAX_TIMES_PER_DAY } from '@doseberry/shared';
import { Pressable, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/chip';
import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatTime } from '@/lib/format-date';

type TimeChipsProps = {
  times: string[];
  onEdit?: (time: string) => void;
  onRemove: (time: string) => void;
  onAdd?: () => void;
  error?: string;
};

/** The day's dose times as removable chips, plus an "Add time" chip. */
export function TimeChips({ times, onEdit, onRemove, onAdd, error }: TimeChipsProps) {
  const theme = useTheme();
  return (
    <View style={styles.container}>
      <ThemedText type="label" themeColor="textSecondary">
        Times
      </ThemedText>
      <View style={styles.row}>
        {times.map((time) => (
          <View
            key={time}
            style={[
              styles.time,
              { backgroundColor: theme.primarySoft, borderColor: theme.primary },
            ]}>
            <Pressable
              accessibilityRole={onEdit ? 'button' : 'text'}
              accessibilityLabel={`${formatTime(time)}${onEdit ? ', change time' : ''}`}
              disabled={!onEdit}
              onPress={() => onEdit?.(time)}
              android_ripple={{ color: theme.surfaceSelected }}
              style={styles.timePress}>
              <Icon name="clock" size={18} color="onPrimarySoft" />
              <ThemedText type="bodyStrong" themeColor="onPrimarySoft">
                {formatTime(time)}
              </ThemedText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remove ${formatTime(time)}`}
              hitSlop={8}
              onPress={() => onRemove(time)}
              style={styles.remove}>
              <Icon name="close" size={16} color="onPrimarySoft" />
            </Pressable>
          </View>
        ))}
        {onAdd && times.length < MAX_TIMES_PER_DAY ? (
          <Chip label="Add time" icon="add" role="button" onPress={onAdd} error={!!error} />
        ) : null}
      </View>
      {error ? (
        <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  time: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  timePress: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingLeft: Spacing.three - 2,
    paddingRight: Spacing.one,
  },
  remove: { paddingHorizontal: Spacing.two + 2, minHeight: 44, justifyContent: 'center' },
});
