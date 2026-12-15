import { TextField } from '@/components/text-field';
import type { BirthDateFieldProps } from '@/features/pets/birth-date-field.types';

/**
 * iOS/web fallback until the iOS pass (M14) adds a native picker: typed YYYY-MM-DD.
 * Android uses birth-date-field.android.tsx.
 */
export function BirthDateField({ value, onChange, error }: BirthDateFieldProps) {
  return (
    <TextField
      label="Birth date (optional)"
      icon="cake"
      value={value ?? ''}
      onChangeText={(text) => onChange(text.trim() === '' ? null : text.trim())}
      placeholder="YYYY-MM-DD"
      keyboardType="numbers-and-punctuation"
      autoCorrect={false}
      error={error}
    />
  );
}
