import { Router } from 'express';

import type { PrismaClient } from '../../db/prisma';

export function healthRouter(prisma?: PrismaClient): Router {
  const router = Router();

  router.get('/health', async (_req, res) => {
    let database: 'ok' | 'unavailable' | 'skipped' = 'skipped';
    if (prisma) {
      try {
        await prisma.$queryRaw`SELECT 1`;
        database = 'ok';
      } catch {
        database = 'unavailable';
      }
    }
    res.status(database === 'unavailable' ? 503 : 200).json({ status: 'ok', database });
  });

  return router;
}
