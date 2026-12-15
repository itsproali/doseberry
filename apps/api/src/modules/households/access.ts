import { ACCESS_ERROR_CODES, type HouseholdRole } from '@doseberry/shared';
import { z } from 'zod';

import type { PrismaClient } from '../../db/prisma';
import { AppError } from '../../lib/errors';

export const notFound = (what = 'Not found') =>
  new AppError(404, ACCESS_ERROR_CODES.NOT_FOUND, what);

export const forbidden = () =>
  new AppError(403, ACCESS_ERROR_CODES.FORBIDDEN, 'Only the household owner can do this');

const idSchema = z.uuid();

/** Parses a route id; anything that isn't a UUID is simply "not found". */
export function parseId(value: unknown, what = 'Not found'): string {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw notFound(what);
  return parsed.data;
}

/**
 * Every household-scoped read and write goes through here (PRD §8).
 * Non-members get 404, never 403, so the API doesn't reveal that a household exists.
 */
export async function requireMembership(
  prisma: PrismaClient,
  userId: string,
  householdId: string,
  options: { role?: HouseholdRole } = {},
): Promise<{ role: HouseholdRole }> {
  const member = await prisma.householdMember.findUnique({
    where: { householdId_userId: { householdId, userId } },
    select: { role: true, status: true },
  });
  if (!member || member.status !== 'ACTIVE') throw notFound('Household not found');
  if (options.role === 'OWNER' && member.role !== 'OWNER') throw forbidden();
  return { role: member.role };
}

/**
 * Membership check for a row the caller asked for by id. A non-member gets the same 404 as
 * for a missing row (`hidden`), so ids from other households reveal nothing (PRD §11).
 * Owner-only failures stay 403: the caller can already see the row.
 */
export async function requireAccessTo(
  prisma: PrismaClient,
  userId: string,
  householdId: string,
  hidden: () => AppError,
  options: { owner?: boolean } = {},
): Promise<{ role: HouseholdRole }> {
  try {
    return await requireMembership(prisma, userId, householdId, {
      role: options.owner ? 'OWNER' : undefined,
    });
  } catch (err) {
    if (err instanceof AppError && err.status === 404) throw hidden();
    throw err;
  }
}
