import { Router } from 'express';

import type { PrismaClient } from '../../db/prisma';

export function healthRouter(prisma: PrismaClient): Router {
  const router = Router();

  // For uptime pingers that keep a free host awake: answers without touching the database, so
  // pings don't keep a scale-to-zero database (Neon) running too.
  router.get('/health/live', (_req, res) => {
    res.json({ status: 'ok' });
  });

  router.get('/health', async (_req, res) => {
    let database: 'ok' | 'unavailable' = 'ok';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'unavailable';
    }
    res.status(database === 'ok' ? 200 : 503).json({ status: 'ok', database });
  });

  return router;
}
