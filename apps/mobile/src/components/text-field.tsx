import { type ComponentRef, type Ref, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Icon, type IconName } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type TextFieldProps = TextInputProps & {
  label: string;
  error?: string;
  hint?: string;
  icon?: IconName;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

export function TextField({
  label,
  error,
  hint,
  icon,
  style,
  ref,
  secureTextEntry,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isSecret = !!secureTextEntry;

  const borderColor = error ? theme.danger : focused ? theme.primary : theme.border;

  return (
    <View style={styles.container}>
      <ThemedText type="label" themeColor="textSecondary">
        {label}
      </ThemedText>
      <View
        style={[
          styles.field,
          rest.multiline && styles.fieldMultiline,
          { backgroundColor: theme.surface, borderColor, borderWidth: focused || error ? 2 : 1 },
        ]}>
        {icon ? (
          <View style={rest.multiline && styles.iconTop}>
            <Icon name={icon} size={20} color={focused ? 'primary' : 'textTertiary'} />
          </View>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={theme.textTertiary}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          secureTextEntry={isSecret && !revealed}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: theme.text }, style]}
          {...rest}
        />
        {isSecret ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            hitSlop={8}
            onPress={() => setRevealed((r) => !r)}
            style={styles.reveal}>
            <Icon
              name={revealed ? 'visibilityOff' : 'visibility'}
              size={20}
              color="textSecondary"
            />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <ThemedText type="caption" themeColor="danger" accessibilityLiveRegion="polite">
          {error}
        </ThemedText>
      ) : hint ? (
        <ThemedText type="caption" themeColor="textTertiary">
          {hint}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two - 2 },
  field: {
    minHeight: 54,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
  },
  fieldMultiline: { alignItems: 'flex-start' },
  iconTop: { paddingTop: Spacing.three - 1 },
  input: { flex: 1, fontSize: 16, paddingVertical: Spacing.three - 2 },
  reveal: {
    minWidth: TouchTarget - 8,
    minHeight: TouchTarget - 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -Spacing.two,
  },
});
