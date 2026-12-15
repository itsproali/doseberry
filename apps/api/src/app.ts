import { randomUUID } from 'node:crypto';

import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import type { Env } from './config/env';
import type { PrismaClient } from './db/prisma';
import { errorHandler, notFoundHandler } from './lib/errors';
import { authRouter } from './modules/auth/auth.routes';
import { createAuthService } from './modules/auth/auth.service';
import { requireAuth } from './modules/auth/require-auth';
import { healthRouter } from './modules/health/health.routes';
import { householdsRouter } from './modules/households/households.routes';
import { createHouseholdsService } from './modules/households/households.service';
import { medicationsRouter } from './modules/medications/medications.routes';
import { createMedicationsService } from './modules/medications/medications.service';
import { petsRouter } from './modules/pets/pets.routes';
import { createPetsService } from './modules/pets/pets.service';
import { schedulesRouter } from './modules/schedules/schedules.routes';
import { createSchedulesService } from './modules/schedules/schedules.service';
import { usersRouter } from './modules/users/users.routes';

export type AppDeps = {
  env: Omit<Env, 'PORT' | 'DATABASE_URL'>;
  prisma: PrismaClient;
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

  const authService = createAuthService({ prisma, env });
  const authenticated = requireAuth({ prisma, env });

  const v1 = express.Router();
  v1.use(healthRouter(prisma));
  v1.use('/auth', authRouter({ authService, env }));
  v1.use(usersRouter({ prisma, requireAuth: authenticated }));
  v1.use(
    '/households',
    householdsRouter({
      householdsService: createHouseholdsService({ prisma }),
      requireAuth: authenticated,
    }),
  );
  v1.use(petsRouter({ petsService: createPetsService({ prisma }), requireAuth: authenticated }));
  v1.use(
    medicationsRouter({
      medicationsService: createMedicationsService({ prisma }),
      requireAuth: authenticated,
    }),
  );
  v1.use(
    schedulesRouter({
      schedulesService: createSchedulesService({ prisma }),
      requireAuth: authenticated,
    }),
  );
  app.use('/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
