import type { Express } from 'express';

import { type AppDeps, createApp } from '../src/app';
import { createPrismaClient, type PrismaClient } from '../src/db/prisma';
import { testDatabaseUrl } from './test-db';

export const TEST_PASSWORD = 'correct horse battery staple';

export function createTestContext(envOverrides: Partial<AppDeps['env']> = {}): {
  app: Express;
  prisma: PrismaClient;
} {
  const prisma = createPrismaClient(testDatabaseUrl());
  const app = createApp({
    prisma,
    env: {
      NODE_ENV: 'test',
      CORS_ORIGINS: [],
      JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
      ACCESS_TOKEN_TTL_SECONDS: 900,
      REFRESH_TOKEN_TTL_DAYS: 30,
      AUTH_RATE_LIMIT: 1000,
      EMAIL_PROVIDER: 'disabled',
      ...envOverrides,
    },
  });
  return { app, prisma };
}

/** Empties every application table between tests. */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  const tables = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  if (tables.length === 0) return;
  const list = tables.map((t) => `"public"."${t.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
}
