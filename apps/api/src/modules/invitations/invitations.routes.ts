import { type RequestHandler, Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import type { Env } from '../../config/env';
import { AppError } from '../../lib/errors';
import { getAuth } from '../auth/require-auth';
import { parseId } from '../households/access';
import type { InvitationsService } from './invitations.service';

/**
 * Tokens travel in request bodies, never in paths, so they stay out of request logs (PRD §14).
 */
export function invitationsRouter(deps: {
  invitationsService: InvitationsService;
  requireAuth: RequestHandler;
  env: Pick<Env, 'AUTH_RATE_LIMIT'>;
}): Router {
  const router = Router();
  const { invitationsService: service } = deps;
  const auth = deps.requireAuth;
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: deps.env.AUTH_RATE_LIMIT,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(new AppError(429, 'RATE_LIMITED', 'Too many attempts, try again later')),
  });

  router.post('/households/:householdId/invitations', auth, async (req, res) => {
    const householdId = parseId(req.params.householdId, 'Household not found');
    res.status(201).json(await service.create(getAuth(req).userId, householdId, req.body));
  });

  router.get('/households/:householdId/invitations', auth, async (req, res) => {
    const householdId = parseId(req.params.householdId, 'Household not found');
    res.json(await service.listPending(getAuth(req).userId, householdId));
  });

  router.delete('/invitations/:invitationId', auth, async (req, res) => {
    const id = parseId(req.params.invitationId, 'Invite not found');
    await service.revoke(getAuth(req).userId, id);
    res.status(204).end();
  });

  router.post('/invitations/preview', limiter, async (req, res) => {
    res.json(await service.preview(req.body));
  });

  router.post('/invitations/accept', limiter, auth, async (req, res) => {
    res.json(await service.accept(getAuth(req).userId, req.body));
  });

  router.delete('/households/:householdId/members/:userId', auth, async (req, res) => {
    const householdId = parseId(req.params.householdId, 'Household not found');
    const memberId = parseId(req.params.userId, 'Member not found');
    await service.removeMember(getAuth(req).userId, householdId, memberId);
    res.status(204).end();
  });

  return router;
}
