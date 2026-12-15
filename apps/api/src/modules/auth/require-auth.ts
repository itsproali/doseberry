import { AUTH_ERROR_CODES } from '@doseberry/shared';
import type { Request, RequestHandler } from 'express';

import type { Env } from '../../config/env';
import type { PrismaClient } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import { type AccessTokenClaims, verifyAccessToken } from './tokens';

const unauthenticated = () =>
  new AppError(401, AUTH_ERROR_CODES.UNAUTHENTICATED, 'Sign in to continue');

/**
 * Verifies the bearer access token and that its session is still active, so sign-out and
 * revocation take effect immediately rather than when the access token expires.
 */
export function requireAuth(deps: {
  prisma: PrismaClient;
  env: Pick<Env, 'JWT_SECRET'>;
}): RequestHandler {
  return async (req, _res, next) => {
    try {
      const header = req.headers.authorization;
      const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
      const claims = token ? await verifyAccessToken(token, deps.env.JWT_SECRET) : null;
      if (!claims) throw unauthenticated();

      const session = await deps.prisma.session.findUnique({
        where: { id: claims.sessionId },
        select: { userId: true, revokedAt: true, expiresAt: true },
      });
      if (
        !session ||
        session.userId !== claims.userId ||
        session.revokedAt ||
        session.expiresAt <= new Date()
      ) {
        throw unauthenticated();
      }

      req.auth = claims;
      next();
    } catch (err) {
      next(err);
    }
  };
}

/** Claims for a route behind requireAuth. */
export function getAuth(req: Request): AccessTokenClaims {
  if (!req.auth) throw unauthenticated();
  return req.auth;
}
