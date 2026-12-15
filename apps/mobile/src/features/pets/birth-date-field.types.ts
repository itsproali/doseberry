export type BirthDateFieldProps = {
  /** "YYYY-MM-DD" or null. */
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
};
