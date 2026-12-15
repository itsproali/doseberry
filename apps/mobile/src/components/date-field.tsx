import { TextField } from '@/components/text-field';
import type { DateFieldProps } from '@/components/date-field.types';

/**
 * iOS/web fallback until the iOS pass (M14) adds a native picker: typed YYYY-MM-DD.
 * Android uses date-field.android.tsx.
 */
export function DateField({ label, value, onChange, icon, error, hint }: DateFieldProps) {
  return (
    <TextField
      label={label}
      icon={icon}
      value={value ?? ''}
      onChangeText={(text) => onChange(text.trim() === '' ? null : text.trim())}
      placeholder="YYYY-MM-DD"
      keyboardType="numbers-and-punctuation"
      autoCorrect={false}
      error={error}
      hint={hint}
    />
  );
}
