/** "YYYY-MM-DD" ↔ a UTC-midnight Date, for Postgres `date` columns. */
export const toDateOnly = (value: string) => new Date(`${value}T00:00:00.000Z`);
export const fromDateOnly = (value: Date) => value.toISOString().slice(0, 10);
