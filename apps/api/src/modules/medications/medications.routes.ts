import { type RequestHandler, Router } from 'express';

import { getAuth } from '../auth/require-auth';
import { parseId } from '../households/access';
import type { MedicationsService } from './medications.service';

export function medicationsRouter(deps: {
  medicationsService: MedicationsService;
  requireAuth: RequestHandler;
}): Router {
  const router = Router();
  const { medicationsService: service } = deps;
  const auth = deps.requireAuth;
  const medicationId = (value: unknown) => parseId(value, 'Medication not found');

  router.get('/pets/:petId/medications', auth, async (req, res) => {
    const petId = parseId(req.params.petId, 'Pet not found');
    res.json(await service.list(getAuth(req).userId, petId, req.query));
  });

  router.post('/pets/:petId/medications', auth, async (req, res) => {
    const petId = parseId(req.params.petId, 'Pet not found');
    res.status(201).json(await service.create(getAuth(req).userId, petId, req.body));
  });

  router.get('/medications/:medicationId', auth, async (req, res) => {
    res.json(await service.get(getAuth(req).userId, medicationId(req.params.medicationId)));
  });

  router.patch('/medications/:medicationId', auth, async (req, res) => {
    const id = medicationId(req.params.medicationId);
    res.json(await service.update(getAuth(req).userId, id, req.body));
  });

  router.delete('/medications/:medicationId', auth, async (req, res) => {
    await service.archive(getAuth(req).userId, medicationId(req.params.medicationId));
    res.status(204).end();
  });

  router.post('/medications/:medicationId/restore', auth, async (req, res) => {
    const id = medicationId(req.params.medicationId);
    res.json(await service.restore(getAuth(req).userId, id));
  });

  return router;
}
