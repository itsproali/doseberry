import { DatePickerDialog, Host } from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/icon';
import { ThemedText } from '@/components/themed-text';
import { Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { BirthDateFieldProps } from '@/features/pets/birth-date-field.types';
import { formatDateOnly } from '@/features/pets/format';

/** Android: a field that opens the Material 3 date picker dialog. */
export function BirthDateField({ value, onChange, error }: BirthDateFieldProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.container}>
      <ThemedText type="label" themeColor="textSecondary">
        Birth date (optional)
      </ThemedText>
      <View
        style={[
          styles.field,
          { backgroundColor: theme.surface, borderColor: error ? theme.danger : theme.border },
        ]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={value ? `Birth date, ${formatDateOnly(value)}` : 'Choose birth date'}
          accessibilityHint={error}
          onPress={() => setOpen(true)}
          android_ripple={{ color: theme.surfaceSelected }}
          style={styles.press}>
          <Icon name="cake" size={20} color={value ? 'primary' : 'textTertiary'} />
          <ThemedText style={styles.text} themeColor={value ? 'text' : 'textTertiary'}>
            {value ? formatDateOnly(value) : 'Choose a date'}
          </ThemedText>
        </Pressable>
        {value ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear birth date"
            hitSlop={8}
            onPress={() => onChange(null)}
            style={styles.clear}>
            <Icon name="close" size={18} color="textSecondary" />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <ThemedText type="caption" themeColor="danger">
          {error}
        </ThemedText>
      ) : null}

      {open ? (
        <Host>
          <DatePickerDialog
            initialDate={value ? `${value}T00:00:00.000Z` : null}
            selectableDates={{ end: new Date() }}
            confirmButtonLabel="Done"
            dismissButtonLabel="Cancel"
            color={theme.primary}
            onDateSelected={(date) => {
              // The picker reports the chosen day at UTC midnight.
              onChange(date.toISOString().slice(0, 10));
              setOpen(false);
            }}
            onDismissRequest={() => setOpen(false)}
          />
        </Host>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.two - 2 },
  field: {
    minHeight: 54,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  press: {
    flex: 1,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    paddingHorizontal: Spacing.three,
  },
  text: { flex: 1 },
  clear: { padding: Spacing.three },
});
