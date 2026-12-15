import { execFileSync } from 'node:child_process';

import pg from 'pg';

import { testDatabaseUrl } from './test-db';

/** Creates the test database if needed and applies all migrations to it. */
export default async function setup() {
  const testUrl = testDatabaseUrl();
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';

  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      'doseberry_test',
    ]);
    if (!rowCount) await admin.query('CREATE DATABASE doseberry_test');
  } finally {
    await admin.end();
  }

  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'ignore',
  });
}
