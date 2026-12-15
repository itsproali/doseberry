import { type RequestHandler, Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { Env } from '../../config/env';
import { AppError } from '../../lib/errors';
import { getAuth } from '../auth/require-auth';
import type { UsersService } from './users.service';

export function usersRouter(deps: {
  usersService: UsersService;
  requireAuth: RequestHandler;
  env: Pick<Env, 'AUTH_RATE_LIMIT'>;
}): Router {
  const router = Router();
  const { usersService: service, requireAuth: auth } = deps;
  // Deletion checks the password, so it is limited like sign-in.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: deps.env.AUTH_RATE_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'RATE_LIMITED', 'Too many attempts, try again later')),
  });

  router.get('/me', auth, async (req, res) => {
    res.json(await service.me(getAuth(req).userId));
  });

  router.get('/me/export', auth, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(await service.export(getAuth(req).userId));
  });

  router.delete('/me', limiter, auth, async (req, res) => {
    await service.deleteAccount(getAuth(req).userId, req.body);
    res.status(204).end();
  });

  return router;
}
