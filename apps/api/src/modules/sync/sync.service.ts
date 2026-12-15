import { type SyncChanges, syncQuerySchema } from '@doseberry/shared';

import type { PrismaClient } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import { toDoseEvent } from '../doses/doses.service';
import { requireMembership } from '../households/access';
import { toMedication } from '../medications/medications.service';
import { toPet } from '../pets/pets.service';

/**
 * Changes are read from a little before the cursor, so a write whose transaction committed
 * just after the previous sync can't slip through. Clients may see a change twice.
 */
const OVERLAP_MS = 30_000;
/** More than this in one category means "refetch everything" instead. */
const MAX_CHANGES = 500;

const encode = (instant: Date) => Buffer.from(instant.toISOString()).toString('base64url');

function decode(cursor: string): Date {
  const date = new Date(Buffer.from(cursor, 'base64url').toString());
  if (Number.isNaN(date.getTime())) throw new AppError(400, 'VALIDATION_FAILED', 'Invalid cursor');
  return date;
}

export function createSyncService({
  prisma,
  now = () => new Date(),
}: {
  prisma: PrismaClient;
  now?: () => Date;
}) {
  return {
    /** Incremental changes for one household since `cursor` (PRD §11, §13). */
    async changes(userId: string, query: unknown): Promise<SyncChanges> {
      const { householdId, cursor } = syncQuerySchema.parse(query);
      const { role } = await requireMembership(prisma, userId, householdId);
      const next = encode(now());
      const empty = { household: null, pets: [], medications: [], doseEvents: [] };
      if (!cursor) return { cursor: next, reset: true, ...empty };

      const since = new Date(decode(cursor).getTime() - OVERLAP_MS);
      const take = MAX_CHANGES + 1;
      const [household, pets, medications, doseEvents] = await Promise.all([
        prisma.household.findFirst({ where: { id: householdId, updatedAt: { gte: since } } }),
        prisma.pet.findMany({
          where: { householdId, updatedAt: { gte: since } },
          orderBy: { updatedAt: 'asc' },
          take,
        }),
        prisma.medication.findMany({
          where: {
            householdId,
            OR: [
              { updatedAt: { gte: since } },
              // Schedule edits and removals change which doses are due.
              { schedules: { some: { updatedAt: { gte: since } } } },
            ],
          },
          include: { schedules: { where: { active: true }, orderBy: { createdAt: 'asc' } } },
          orderBy: { updatedAt: 'asc' },
          take,
        }),
        prisma.doseEvent.findMany({
          where: { householdId, recordedAtUtc: { gte: since } },
          include: { recordedBy: { select: { id: true, email: true } } },
          orderBy: { recordedAtUtc: 'asc' },
          take,
        }),
      ]);
      if ([pets, medications, doseEvents].some((list) => list.length > MAX_CHANGES)) {
        return { cursor: next, reset: true, ...empty };
      }
      return {
        cursor: next,
        reset: false,
        household: household ? { id: household.id, name: household.name, role } : null,
        pets: pets.map(toPet),
        medications: medications.map((m) => toMedication(m)),
        doseEvents: doseEvents.map(toDoseEvent),
      };
    },
  };
}

export type SyncService = ReturnType<typeof createSyncService>;
