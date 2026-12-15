import { type RequestHandler, Router } from 'express';

import { getAuth } from '../auth/require-auth';
import { parseId } from './access';
import type { HouseholdsService } from './households.service';

export function householdsRouter(deps: {
  householdsService: HouseholdsService;
  requireAuth: RequestHandler;
}): Router {
  const router = Router();
  const { householdsService: service } = deps;
  router.use(deps.requireAuth);

  router.get('/', async (req, res) => {
    res.json(await service.list(getAuth(req).userId));
  });

  router.post('/', async (req, res) => {
    res.status(201).json(await service.create(getAuth(req).userId, req.body));
  });

  router.get('/:householdId', async (req, res) => {
    const id = parseId(req.params.householdId, 'Household not found');
    res.json(await service.get(getAuth(req).userId, id));
  });

  router.patch('/:householdId', async (req, res) => {
    const id = parseId(req.params.householdId, 'Household not found');
    res.json(await service.rename(getAuth(req).userId, id, req.body));
  });

  return router;
}
