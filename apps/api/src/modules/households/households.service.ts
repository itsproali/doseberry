import {
  DEFAULT_HOUSEHOLD_NAME,
  type HouseholdDetail,
  type HouseholdSummary,
  createHouseholdSchema,
  updateHouseholdSchema,
} from '@doseberry/shared';

import type { PrismaClient } from '../../db/prisma';
import type { Prisma } from '../../generated/prisma/client';
import { requireMembership } from './access';

type Tx = Prisma.TransactionClient | PrismaClient;

/** Creates a household with `userId` as its owner. Use inside a transaction. */
export async function createOwnedHousehold(tx: Tx, userId: string, name = DEFAULT_HOUSEHOLD_NAME) {
  return tx.household.create({
    data: { name, ownerUserId: userId, members: { create: { userId, role: 'OWNER' } } },
  });
}

export function createHouseholdsService({ prisma }: { prisma: PrismaClient }) {
  return {
    async list(userId: string): Promise<HouseholdSummary[]> {
      const memberships = await prisma.householdMember.findMany({
        where: { userId, status: 'ACTIVE' },
        include: { household: { select: { name: true } } },
        orderBy: { joinedAt: 'asc' },
      });
      return memberships.map((m) => ({ id: m.householdId, name: m.household.name, role: m.role }));
    },

    async create(userId: string, body: unknown): Promise<HouseholdSummary> {
      const { name } = createHouseholdSchema.parse(body);
      const household = await prisma.$transaction((tx) => createOwnedHousehold(tx, userId, name));
      return { id: household.id, name: household.name, role: 'OWNER' };
    },

    async get(userId: string, householdId: string): Promise<HouseholdDetail> {
      const { role } = await requireMembership(prisma, userId, householdId);
      const household = await prisma.household.findUniqueOrThrow({
        where: { id: householdId },
        include: {
          members: {
            where: { status: 'ACTIVE' },
            include: { user: { select: { email: true } } },
            orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
          },
        },
      });
      return {
        id: household.id,
        name: household.name,
        role,
        createdAt: household.createdAt.toISOString(),
        members: household.members.map((m) => ({
          userId: m.userId,
          email: m.user.email,
          role: m.role,
          joinedAt: m.joinedAt.toISOString(),
        })),
      };
    },

    async rename(userId: string, householdId: string, body: unknown): Promise<HouseholdSummary> {
      const { name } = updateHouseholdSchema.parse(body);
      await requireMembership(prisma, userId, householdId, { role: 'OWNER' });
      const household = await prisma.household.update({
        where: { id: householdId },
        data: { name },
      });
      return { id: household.id, name: household.name, role: 'OWNER' };
    },
  };
}

export type HouseholdsService = ReturnType<typeof createHouseholdsService>;
