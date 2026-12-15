import 'dotenv/config';

/** Same server as DATABASE_URL, separate `doseberry_test` database. */
export function testDatabaseUrl(): string {
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error('DATABASE_URL must be set to run API tests');
  const url = new URL(base);
  url.pathname = '/doseberry_test';
  return url.toString();
}
