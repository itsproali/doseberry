import type { IconName } from '@/components/icon';

export type DateFieldProps = {
  label: string;
  /** "YYYY-MM-DD" or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  icon?: IconName;
  error?: string;
  hint?: string;
  placeholder?: string;
  /** Shows a clear button; leave off for required dates. */
  clearable?: boolean;
  /** Earliest / latest selectable day, "YYYY-MM-DD". */
  min?: string;
  max?: string;
};
