import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type CardProps = PropsWithChildren<{
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'muted';
}>;

/** Rounded surface for grouped content. Pressable when given onPress. */
export function Card({
  onPress,
  accessibilityLabel,
  style,
  tone = 'surface',
  children,
}: CardProps) {
  const theme = useTheme();
  const base = [
    styles.card,
    {
      backgroundColor: tone === 'muted' ? theme.surfaceMuted : theme.surface,
      borderColor: theme.border,
    },
    style,
  ];

  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      android_ripple={{ color: theme.surfaceSelected }}
      style={({ pressed }) => [base, pressed && { backgroundColor: theme.surfaceMuted }]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three,
    gap: Spacing.two,
    overflow: 'hidden',
  },
});
