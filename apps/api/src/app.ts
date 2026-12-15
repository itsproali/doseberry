import { randomUUID } from 'node:crypto';

import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import type { Env } from './config/env';
import type { PrismaClient } from './db/prisma';
import { errorHandler, notFoundHandler } from './lib/errors';
import { healthRouter } from './modules/health/health.routes';

export type AppDeps = {
  env: Pick<Env, 'NODE_ENV' | 'CORS_ORIGINS'>;
  prisma?: PrismaClient;
};

/**
 * Modular monolith (PRD §12): each feature lives in src/modules/<name>/ with its own
 * routes → validation → service → data access, and is mounted under /v1 here.
 */
export function createApp({ env, prisma }: AppDeps): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    pinoHttp({
      enabled: env.NODE_ENV !== 'test',
      genReqId: (req, res) => {
        const id = req.headers['x-request-id']?.toString() || randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
      // Never log credentials or tokens (PRD §14).
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS }));
  app.use(express.json({ limit: '100kb' }));

  const v1 = express.Router();
  v1.use(healthRouter(prisma));
  // Mount feature modules here as they are built:
  // v1.use('/auth', authRouter(deps)); v1.use('/pets', petsRouter(deps)); ...
  app.use('/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
