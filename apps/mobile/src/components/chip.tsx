import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** Read out instead of the label, e.g. "Monday" for "Mon". */
  accessibilityLabel?: string;
  /** "radio" for single choice, "checkbox" for multiple choice, "button" for actions. */
  role?: 'radio' | 'checkbox' | 'button';
  error?: boolean;
};

/** Material-style filter chip. Selection shows with colour, border and a check, not colour alone. */
export function Chip({
  label,
  selected = false,
  onPress,
  icon,
  accessibilityLabel,
  role = 'radio',
  error,
}: ChipProps) {
  const theme = useTheme();
  const leading = selected && role !== 'button' ? 'check' : icon;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityState={role === 'button' ? undefined : { checked: selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={4}
      android_ripple={{ color: theme.surfaceSelected }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? theme.primarySoft : theme.surface,
          borderColor: selected ? theme.primary : error ? theme.danger : theme.borderStrong,
        },
      ]}>
      {leading ? (
        <Icon name={leading} size={16} color={selected ? 'onPrimarySoft' : 'textSecondary'} />
      ) : null}
      <ThemedText type="label" themeColor={selected ? 'onPrimarySoft' : 'text'}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.three - 2,
    borderRadius: Radius.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
