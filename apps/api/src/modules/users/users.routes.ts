import type { MeResponse } from '@doseberry/shared';
import { type RequestHandler, Router } from 'express';

import type { PrismaClient } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import { toAuthUser } from '../auth/auth.service';
import { getAuth } from '../auth/require-auth';

export function usersRouter(deps: { prisma: PrismaClient; requireAuth: RequestHandler }): Router {
  const router = Router();
  const { prisma } = deps;

  router.get('/me', deps.requireAuth, async (req, res) => {
    const { userId } = getAuth(req);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        memberships: {
          where: { status: 'ACTIVE' },
          include: { household: { select: { name: true } } },
          orderBy: { joinedAt: 'asc' },
        },
      },
    });
    if (!user || user.deletedAt) throw new AppError(404, 'NOT_FOUND', 'Account not found');

    const body: MeResponse = {
      user: toAuthUser(user),
      memberships: user.memberships.map((m) => ({
        householdId: m.householdId,
        householdName: m.household.name,
        role: m.role,
      })),
    };
    res.json(body);
  });

  return router;
}
