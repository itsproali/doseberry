import { type RequestHandler, type Response, Router } from 'express';

import { getAuth } from '../auth/require-auth';
import { notFound, parseId } from '../households/access';
import type { DosesService, RecordResult } from './doses.service';

/** 201 for a new event; 200 plus Idempotent-Replayed for a retry of one already saved. */
function sendRecorded(res: Response, result: RecordResult) {
  if (result.replayed) res.setHeader('Idempotent-Replayed', 'true');
  res.status(result.replayed ? 200 : 201).json(result.event);
}

export function dosesRouter(deps: {
  dosesService: DosesService;
  requireAuth: RequestHandler;
}): Router {
  const router = Router();
  const { dosesService: service } = deps;
  const auth = deps.requireAuth;

  router.get('/households/:householdId/doses', auth, async (req, res) => {
    const householdId = parseId(req.params.householdId, 'Household not found');
    res.json(await service.listWindow(getAuth(req).userId, householdId, req.query));
  });

  router.get('/households/:householdId/history', auth, async (req, res) => {
    const householdId = parseId(req.params.householdId, 'Household not found');
    res.json(await service.householdHistory(getAuth(req).userId, householdId, req.query));
  });

  router.get('/pets/:petId/doses', auth, async (req, res) => {
    const petId = parseId(req.params.petId, 'Pet not found');
    res.json(await service.petHistory(getAuth(req).userId, petId, req.query));
  });

  router.get('/doses/:key', auth, async (req, res) => {
    if (typeof req.params.key !== 'string') throw notFound('Dose not found');
    res.json(await service.get(getAuth(req).userId, req.params.key));
  });

  router.post('/dose-events', auth, async (req, res) => {
    const result = await service.record(getAuth(req).userId, req.get('Idempotency-Key'), req.body);
    sendRecorded(res, result);
  });

  router.post('/dose-events/:eventId/corrections', auth, async (req, res) => {
    const eventId = parseId(req.params.eventId, 'Dose event not found');
    const result = await service.correct(
      getAuth(req).userId,
      eventId,
      req.get('Idempotency-Key'),
      req.body,
    );
    sendRecorded(res, result);
  });

  return router;
}
