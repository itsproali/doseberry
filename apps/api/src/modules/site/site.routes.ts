import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { Env } from '../../config/env';
import { AppError } from '../../lib/errors';
import type { SiteService } from './site.service';

export function siteRouter(deps: {
  siteService: SiteService;
  env: Pick<Env, 'AUTH_RATE_LIMIT'>;
}): Router {
  const router = Router();
  const { siteService: service } = deps;
  // Open forms: limited per IP like sign-in.
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: deps.env.AUTH_RATE_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'RATE_LIMITED', 'Too many attempts, try again later')),
  });

  router.post('/support-requests', limiter, async (req, res) => {
    await service.createSupportRequest(req.body);
    res.status(202).end();
  });

  router.post('/newsletter', limiter, async (req, res) => {
    await service.subscribe(req.body);
    res.status(204).end();
  });

  router.get('/flags', async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(await service.flags());
  });

  return router;
}
