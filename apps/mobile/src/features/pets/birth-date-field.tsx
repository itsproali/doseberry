import { DateField } from '@/components/date-field';
import { todayOnDevice } from '@/lib/format-date';

type BirthDateFieldProps = {
  /** "YYYY-MM-DD" or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
};

export function BirthDateField({ value, onChange, error }: BirthDateFieldProps) {
  return (
    <DateField
      label="Birth date (optional)"
      icon="cake"
      value={value}
      onChange={onChange}
      error={error}
      clearable
      max={todayOnDevice()}
    />
  );
}
