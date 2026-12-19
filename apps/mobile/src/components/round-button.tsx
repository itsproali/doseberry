import { Pressable, StyleSheet } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Glows, Gradients } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  icon: IconName;
  /** Spoken label; there is no visible text. */
  accessibilityLabel: string;
  onPress: () => void;
  variant?: 'primary' | 'quiet';
  size?: number;
};

/** Circular icon button: the gradient primary action, or a quiet secondary one. */
export function RoundButton({
  icon,
  accessibilityLabel,
  onPress,
  variant = 'primary',
  size = 52,
}: Props) {
  const theme = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={6}
      android_ripple={{ color: 'rgba(255,255,255,0.25)', borderless: true }}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: size / 2 },
        primary
          ? { backgroundImage: Gradients.brand, boxShadow: Glows.primary }
          : { backgroundColor: theme.surfaceMuted, borderColor: theme.border, borderWidth: 1 },
        { transform: [{ scale: pressed ? 0.9 : 1 }] },
      ]}>
      <Icon
        name={icon}
        size={primary ? size * 0.46 : size * 0.4}
        tintColor={primary ? '#FFFFFF' : theme.textSecondary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
});
