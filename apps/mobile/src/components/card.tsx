import type { PropsWithChildren } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Glows, Radius, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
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
  const dark = useColorScheme() === 'dark';
  const base = [
    styles.card,
    {
      backgroundColor: tone === 'muted' ? theme.surfaceMuted : theme.surface,
      borderColor: theme.border,
    },
    // Light: soft lifted shadow. Dark: a faint top highlight reads as glass.
    dark
      ? { backgroundImage: 'linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0))' }
      : tone === 'surface' && { boxShadow: Glows.soft },
    style,
  ];

  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      android_ripple={{ color: theme.surfaceSelected }}
      style={({ pressed }) => [
        base,
        pressed && { backgroundColor: theme.surfaceMuted, transform: [{ scale: 0.985 }] },
      ]}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.two,
    overflow: 'hidden',
  },
});
