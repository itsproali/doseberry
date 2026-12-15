import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

import {
  ACCOUNT_ERROR_CODES,
  EMAIL_CODE_COOLDOWN_SECONDS,
  EMAIL_CODE_MAX_ATTEMPTS,
} from '@doseberry/shared';

import type { PrismaClient } from '../../db/prisma';
import type { EmailCodePurpose, Prisma } from '../../generated/prisma/client';
import { AppError } from '../../lib/errors';

type Tx = Prisma.TransactionClient | PrismaClient;

/** One answer for wrong, expired, used and exhausted codes. */
export const invalidCode = () =>
  new AppError(400, ACCOUNT_ERROR_CODES.CODE_INVALID, 'That code is wrong or has expired.');

/**
 * Issues and checks one-time email codes. Codes are keyed with the server secret, so a leaked
 * table can't be brute-forced offline, and bound to the user and purpose.
 */
export function createEmailCodes(deps: { prisma: PrismaClient; secret: string; now: () => Date }) {
  const { prisma, secret, now } = deps;

  const hash = (userId: string, purpose: EmailCodePurpose, code: string) =>
    createHmac('sha256', secret).update(`${purpose}:${userId}:${code}`).digest('hex');

  return {
    /**
     * A fresh code for the user, replacing any unused one. Throws CODE_COOLDOWN when asked again
     * within the cooldown, unless `skipCooldown` (e.g. the code sent at sign-up).
     */
    async issue(
      userId: string,
      purpose: EmailCodePurpose,
      ttlMinutes: number,
      options: { skipCooldown?: boolean } = {},
    ): Promise<string> {
      const at = now();
      if (!options.skipCooldown) {
        const recent = await prisma.emailCode.findFirst({
          where: {
            userId,
            purpose,
            createdAt: { gt: new Date(at.getTime() - EMAIL_CODE_COOLDOWN_SECONDS * 1000) },
          },
          select: { id: true },
        });
        if (recent) {
          throw new AppError(
            429,
            ACCOUNT_ERROR_CODES.CODE_COOLDOWN,
            'A code was just sent. Wait a minute before asking for another.',
          );
        }
      }
      const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
      await prisma.$transaction([
        prisma.emailCode.updateMany({
          where: { userId, purpose, consumedAt: null },
          data: { consumedAt: at },
        }),
        prisma.emailCode.create({
          data: {
            userId,
            purpose,
            codeHash: hash(userId, purpose, code),
            expiresAt: new Date(at.getTime() + ttlMinutes * 60_000),
            createdAt: at,
          },
        }),
      ]);
      return code;
    },

    /**
     * Uses up the user's current code if `code` matches; otherwise counts a wrong try and throws
     * CODE_INVALID. Runs in `tx` so the caller's change and the consumption commit together.
     */
    async consume(tx: Tx, userId: string, purpose: EmailCodePurpose, code: string) {
      const at = now();
      const current = await tx.emailCode.findFirst({
        where: { userId, purpose, consumedAt: null, expiresAt: { gt: at } },
        orderBy: { createdAt: 'desc' },
      });
      if (!current || current.attempts >= EMAIL_CODE_MAX_ATTEMPTS) throw invalidCode();

      const expected = Buffer.from(current.codeHash, 'hex');
      const given = Buffer.from(hash(userId, purpose, code), 'hex');
      if (!timingSafeEqual(expected, given)) {
        // Outside `tx`, so the wrong try is counted even though the caller's work rolls back.
        await prisma.emailCode.update({
          where: { id: current.id },
          data: { attempts: { increment: 1 } },
        });
        throw invalidCode();
      }
      const { count } = await tx.emailCode.updateMany({
        where: { id: current.id, consumedAt: null },
        data: { consumedAt: at },
      });
      if (count !== 1) throw invalidCode();
    },
  };
}

export type EmailCodes = ReturnType<typeof createEmailCodes>;
