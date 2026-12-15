import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { Env } from '../../config/env';
import { AppError } from '../../lib/errors';
import type { AuthService } from './auth.service';

export function authRouter(deps: {
  authService: AuthService;
  env: Pick<Env, 'AUTH_RATE_LIMIT'>;
}): Router {
  const router = Router();
  const { authService } = deps;

  // PRD §14: rate-limit authentication endpoints.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: deps.env.AUTH_RATE_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'RATE_LIMITED', 'Too many attempts, try again later')),
  });

  router.post('/register', limiter, async (req, res) => {
    res.status(201).json(await authService.register(req.body));
  });

  router.post('/login', limiter, async (req, res) => {
    res.json(await authService.login(req.body));
  });

  router.post('/refresh', limiter, async (req, res) => {
    res.json(await authService.refresh(req.body));
  });

  router.post('/logout', async (req, res) => {
    await authService.logout(req.body);
    res.status(204).end();
  });

  return router;
}
