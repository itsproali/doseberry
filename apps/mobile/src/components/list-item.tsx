import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ListItemProps = {
  title: string;
  subtitle?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
};

/** A row inside a Card or list. Shows a chevron when pressable and no trailing is given. */
export function ListItem({ title, subtitle, leading, trailing, onPress }: ListItemProps) {
  const theme = useTheme();
  const content = (
    <>
      {leading}
      <View style={styles.text}>
        <ThemedText type="bodyStrong" numberOfLines={1}>
          {title}
        </ThemedText>
        {subtitle ? (
          <ThemedText type="label" themeColor="textSecondary" numberOfLines={2}>
            {subtitle}
          </ThemedText>
        ) : null}
      </View>
      {trailing ?? (onPress ? <Icon name="chevronRight" size={20} color="textTertiary" /> : null)}
    </>
  );

  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: theme.surfaceSelected }}
      style={({ pressed }) => [
        styles.row,
        styles.pressable,
        // iOS has no ripple: tint the row while it's held.
        pressed && Platform.OS === 'ios' && { backgroundColor: theme.surfaceSelected },
      ]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: TouchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.two,
  },
  // The press highlight is a rounded pill inset in the card, not a hard-edged band: it
  // reaches into the card's padding by Spacing.two on each side.
  pressable: {
    marginHorizontal: -Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  text: { flex: 1, gap: Spacing.half },
});
