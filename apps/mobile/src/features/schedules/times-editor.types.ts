export type TimesEditorProps = {
  /** Sorted "HH:mm" local wall times. */
  times: string[];
  onChange: (times: string[]) => void;
  error?: string;
};

/** Adds or replaces a time, keeping the list sorted and free of duplicates. */
export function withTime(times: string[], time: string, replacing?: string): string[] {
  const rest = replacing ? times.filter((t) => t !== replacing) : times;
  return [...new Set([...rest, time])].sort();
}
