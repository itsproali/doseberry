import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
} from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { Fonts, Glows, Gradients, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonVariant = 'primary' | 'tonal' | 'outline' | 'ghost' | 'danger';

type ButtonProps = Omit<PressableProps, 'children'> & {
  title: string;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  icon?: IconName;
  loading?: boolean;
};

const VARIANTS: Record<
  ButtonVariant,
  { bg: ThemeColor | null; fg: ThemeColor; border?: ThemeColor }
> = {
  primary: { bg: 'primary', fg: 'onPrimary' },
  tonal: { bg: 'primarySoft', fg: 'onPrimarySoft' },
  outline: { bg: null, fg: 'text', border: 'borderStrong' },
  ghost: { bg: null, fg: 'primary' },
  danger: { bg: 'dangerSoft', fg: 'danger' },
};

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  icon,
  loading,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const theme = useTheme();
  const v = VARIANTS[variant];
  const isDisabled = disabled || loading;
  // The primary gradient is the same in both schemes, so its label is always white.
  const fg = variant === 'primary' ? '#FFFFFF' : theme[v.fg];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      android_ripple={{
        color: variant === 'primary' ? 'rgba(255,255,255,0.25)' : theme.surfaceSelected,
      }}
      style={(state) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        {
          backgroundColor: v.bg ? theme[v.bg] : 'transparent',
          borderColor: v.border ? theme[v.border] : 'transparent',
          borderWidth: v.border ? 1 : 0,
          opacity: isDisabled ? 0.5 : Platform.OS === 'ios' && state.pressed ? 0.85 : 1,
          transform: [{ scale: state.pressed ? 0.97 : 1 }],
        },
        variant === 'primary' && !isDisabled && styles.primary,
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={styles.row}>
          {icon ? <Icon name={icon} size={size === 'sm' ? 18 : 20} tintColor={fg} /> : null}
          <Text style={[styles.label, size === 'sm' && styles.labelSm, { color: fg }]}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  primary: { backgroundImage: Gradients.brand, boxShadow: Glows.primary },
  base: {
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  md: { minHeight: 54, paddingHorizontal: Spacing.four },
  sm: { minHeight: 40, paddingHorizontal: Spacing.three },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  label: { fontFamily: Fonts.display, fontSize: 16, fontWeight: 600, letterSpacing: -0.1 },
  labelSm: { fontSize: 14 },
});
