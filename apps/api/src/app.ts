import { randomUUID } from 'node:crypto';

import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import type { Env } from './config/env';
import type { PrismaClient } from './db/prisma';
import { errorHandler, notFoundHandler } from './lib/errors';
import { createMailer, type Mailer } from './lib/mailer';
import { createNewsletter, type Newsletter } from './lib/newsletter';
import { adminRouter } from './modules/admin/admin.routes';
import { createAdminService } from './modules/admin/admin.service';
import { authRouter } from './modules/auth/auth.routes';
import { createAuthService } from './modules/auth/auth.service';
import {
  type AppleTokenClient,
  createAppleTokenClient,
  createIdTokenVerifier,
  type IdTokenVerifier,
} from './modules/auth/oauth';
import { requireAuth } from './modules/auth/require-auth';
import { dosesRouter } from './modules/doses/doses.routes';
import { createDosesService } from './modules/doses/doses.service';
import { invitationsRouter } from './modules/invitations/invitations.routes';
import { createInvitationsService } from './modules/invitations/invitations.service';
import { syncRouter } from './modules/sync/sync.routes';
import { createSyncService } from './modules/sync/sync.service';
import { healthRouter } from './modules/health/health.routes';
import { householdsRouter } from './modules/households/households.routes';
import { createHouseholdsService } from './modules/households/households.service';
import { medicationsRouter } from './modules/medications/medications.routes';
import { createMedicationsService } from './modules/medications/medications.service';
import { petsRouter } from './modules/pets/pets.routes';
import { createPetsService } from './modules/pets/pets.service';
import { schedulesRouter } from './modules/schedules/schedules.routes';
import { createSchedulesService } from './modules/schedules/schedules.service';
import { siteRouter } from './modules/site/site.routes';
import { createSiteService } from './modules/site/site.service';
import { usersRouter } from './modules/users/users.routes';
import { createUsersService } from './modules/users/users.service';

export type AppDeps = {
  env: Omit<Env, 'PORT' | 'DATABASE_URL'>;
  prisma: PrismaClient;
  /** The clock for time-dependent rules; tests pin it. */
  now?: () => Date;
  /** Outbound email; built from env when omitted. Tests pass a recording fake. */
  mailer?: Mailer;
  /** Apple/Google ID token checks; built from env when omitted. Tests pass a fake. */
  verifyIdToken?: IdTokenVerifier;
  /** Apple token endpoints (revoke on deletion); built from env when omitted. */
  appleTokens?: AppleTokenClient;
  /** Newsletter signups (Resend contacts); built from env when omitted. */
  newsletter?: Newsletter;
};

/**
 * Modular monolith (PRD §12): each feature lives in src/modules/<name>/ with its own
 * routes → validation → service → data access, and is mounted under /v1 here.
 */
export function createApp({
  env,
  prisma,
  now,
  mailer = createMailer(env),
  verifyIdToken = createIdTokenVerifier(env),
  appleTokens = createAppleTokenClient(env),
  newsletter = createNewsletter(env),
}: AppDeps): Express {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) app.set('trust proxy', env.TRUST_PROXY);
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

  const authService = createAuthService({
    prisma,
    env,
    mailer,
    verifyIdToken,
    appleTokens,
    now,
  });
  const authenticated = requireAuth({ prisma, env });

  const v1 = express.Router();
  v1.use(healthRouter(prisma));
  v1.use('/auth', authRouter({ authService, requireAuth: authenticated, env }));
  v1.use(
    usersRouter({
      usersService: createUsersService({
        prisma,
        emailEnabled: mailer.enabled,
        verifyIdToken,
        appleTokens,
        now,
      }),
      requireAuth: authenticated,
      env,
    }),
  );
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
  v1.use(
    dosesRouter({ dosesService: createDosesService({ prisma, now }), requireAuth: authenticated }),
  );
  v1.use(
    invitationsRouter({
      invitationsService: createInvitationsService({
        prisma,
        now,
        mailer,
        webUrl: env.APP_WEB_URL,
      }),
      requireAuth: authenticated,
      env,
    }),
  );
  v1.use(
    syncRouter({ syncService: createSyncService({ prisma, now }), requireAuth: authenticated }),
  );
  v1.use(siteRouter({ siteService: createSiteService({ prisma, newsletter }), env }));
  v1.use(
    '/admin',
    adminRouter({
      adminService: createAdminService({ prisma, adminEmails: env.ADMIN_EMAILS, now }),
      requireAuth: authenticated,
    }),
  );
  app.use('/v1', v1);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
