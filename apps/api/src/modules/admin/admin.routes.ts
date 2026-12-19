import { type RequestHandler, Router } from 'express';

import { getAuth } from '../auth/require-auth';
import type { AdminService } from './admin.service';

/** /v1/admin: counts, website requests and feature flags. No pet or medication details. */
export function adminRouter(deps: {
  adminService: AdminService;
  requireAuth: RequestHandler;
}): Router {
  const router = Router();
  const { adminService: service } = deps;

  const requireAdmin: RequestHandler = async (req, _res, next) => {
    try {
      await service.assertAdmin(getAuth(req).userId);
      next();
    } catch (err) {
      next(err);
    }
  };
  router.use(deps.requireAuth, requireAdmin, (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  router.get('/stats', async (_req, res) => {
    res.json(await service.stats());
  });

  router.get('/support-requests', async (req, res) => {
    res.json(await service.supportRequests(req.query));
  });

  router.patch('/support-requests/:id', async (req, res) => {
    await service.updateSupportRequest(req.params.id, req.body);
    res.status(204).end();
  });

  router.get('/flags', async (_req, res) => {
    res.json(await service.flags());
  });

  router.put('/flags/:key', async (req, res) => {
    res.json(await service.setFlag(req.params.key, req.body));
  });

  router.delete('/flags/:key', async (req, res) => {
    await service.deleteFlag(req.params.key);
    res.status(204).end();
  });

  return router;
}
