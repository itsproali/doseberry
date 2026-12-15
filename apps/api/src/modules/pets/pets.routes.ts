import { type RequestHandler, Router } from 'express';

import { getAuth } from '../auth/require-auth';
import { parseId } from '../households/access';
import type { PetsService } from './pets.service';

export function petsRouter(deps: {
  petsService: PetsService;
  requireAuth: RequestHandler;
}): Router {
  const router = Router();
  const { petsService: service } = deps;
  const auth = deps.requireAuth;

  router.get('/households/:householdId/pets', auth, async (req, res) => {
    const householdId = parseId(req.params.householdId, 'Household not found');
    res.json(await service.list(getAuth(req).userId, householdId, req.query));
  });

  router.post('/households/:householdId/pets', auth, async (req, res) => {
    const householdId = parseId(req.params.householdId, 'Household not found');
    res.status(201).json(await service.create(getAuth(req).userId, householdId, req.body));
  });

  router.get('/pets/:petId', auth, async (req, res) => {
    res.json(await service.get(getAuth(req).userId, parseId(req.params.petId, 'Pet not found')));
  });

  router.patch('/pets/:petId', auth, async (req, res) => {
    const petId = parseId(req.params.petId, 'Pet not found');
    res.json(await service.update(getAuth(req).userId, petId, req.body));
  });

  router.delete('/pets/:petId', auth, async (req, res) => {
    await service.archive(getAuth(req).userId, parseId(req.params.petId, 'Pet not found'));
    res.status(204).end();
  });

  router.post('/pets/:petId/restore', auth, async (req, res) => {
    const petId = parseId(req.params.petId, 'Pet not found');
    res.json(await service.restore(getAuth(req).userId, petId));
  });

  return router;
}
