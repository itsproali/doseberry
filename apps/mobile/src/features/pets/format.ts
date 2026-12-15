/** "2021-04-02" → "2 Apr 2021" in the device locale, without time zone shifts. */
export function formatDateOnly(value: string): string {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
