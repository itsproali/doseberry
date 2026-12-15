import { type RequestHandler, Router } from 'express';

import { getAuth } from '../auth/require-auth';
import type { SyncService } from './sync.service';

export function syncRouter(deps: {
  syncService: SyncService;
  requireAuth: RequestHandler;
}): Router {
  const router = Router();
  router.get('/sync/changes', deps.requireAuth, async (req, res) => {
    res.json(await deps.syncService.changes(getAuth(req).userId, req.query));
  });
  return router;
}
