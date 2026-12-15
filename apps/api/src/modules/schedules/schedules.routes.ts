import { type RequestHandler, Router } from 'express';

import { getAuth } from '../auth/require-auth';
import { parseId } from '../households/access';
import type { SchedulesService } from './schedules.service';

export function schedulesRouter(deps: {
  schedulesService: SchedulesService;
  requireAuth: RequestHandler;
}): Router {
  const router = Router();
  const { schedulesService: service } = deps;
  const auth = deps.requireAuth;

  router.get('/medications/:medicationId/schedules', auth, async (req, res) => {
    const medicationId = parseId(req.params.medicationId, 'Medication not found');
    res.json(await service.list(getAuth(req).userId, medicationId, req.query));
  });

  router.post('/medications/:medicationId/schedules', auth, async (req, res) => {
    const medicationId = parseId(req.params.medicationId, 'Medication not found');
    res.status(201).json(await service.create(getAuth(req).userId, medicationId, req.body));
  });

  router.get('/schedules/:scheduleId', auth, async (req, res) => {
    const scheduleId = parseId(req.params.scheduleId, 'Schedule not found');
    res.json(await service.get(getAuth(req).userId, scheduleId));
  });

  router.patch('/schedules/:scheduleId', auth, async (req, res) => {
    const scheduleId = parseId(req.params.scheduleId, 'Schedule not found');
    res.json(await service.update(getAuth(req).userId, scheduleId, req.body));
  });

  router.delete('/schedules/:scheduleId', auth, async (req, res) => {
    const scheduleId = parseId(req.params.scheduleId, 'Schedule not found');
    await service.deactivate(getAuth(req).userId, scheduleId);
    res.status(204).end();
  });

  return router;
}
