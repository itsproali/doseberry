import {
  type AdminStats,
  type FeatureFlag,
  featureFlagKeySchema,
  featureFlagUpdateSchema,
  SUPPORT_REQUEST_STATUSES,
  type SupportRequestItem,
  supportRequestUpdateSchema,
} from '@doseberry/shared';
import { z } from 'zod';

import type { PrismaClient } from '../../db/prisma';
import { AppError } from '../../lib/errors';

const DAY_MS = 24 * 60 * 60 * 1000;
const listQuerySchema = z.object({ status: z.enum(SUPPORT_REQUEST_STATUSES).optional() });

export function createAdminService(deps: {
  prisma: PrismaClient;
  adminEmails: readonly string[];
  now?: () => Date;
}) {
  const { prisma } = deps;
  const now = deps.now ?? (() => new Date());

  return {
    /** Admin = a verified account whose email is in ADMIN_EMAILS. */
    async assertAdmin(userId: string): Promise<void> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, emailVerifiedAt: true, deletedAt: true },
      });
      const ok =
        !!user &&
        !user.deletedAt &&
        !!user.emailVerifiedAt &&
        deps.adminEmails.includes(user.email.toLowerCase());
      if (!ok) throw new AppError(403, 'FORBIDDEN', 'Admins only');
    },

    async stats(): Promise<AdminStats> {
      const t = now();
      const since = (days: number) => new Date(t.getTime() - days * DAY_MS);
      const live = { deletedAt: null };
      const [total, verified, last7, last30, households, pets, medications, doses, open] =
        await Promise.all([
          prisma.user.count({ where: live }),
          prisma.user.count({ where: { ...live, emailVerifiedAt: { not: null } } }),
          prisma.user.count({ where: { ...live, createdAt: { gte: since(7) } } }),
          prisma.user.count({ where: { ...live, createdAt: { gte: since(30) } } }),
          prisma.household.count(),
          prisma.pet.count({ where: { archivedAt: null } }),
          prisma.medication.count({ where: { archivedAt: null } }),
          prisma.doseEvent.count({ where: { recordedAtUtc: { gte: since(7) } } }),
          prisma.supportRequest.count({ where: { status: 'OPEN' } }),
        ]);
      return {
        users: { total, verified, last7Days: last7, last30Days: last30 },
        households,
        pets,
        medications,
        doseEventsLast7Days: doses,
        openSupportRequests: open,
        generatedAt: t.toISOString(),
      };
    },

    async supportRequests(query: unknown): Promise<SupportRequestItem[]> {
      const { status } = listQuerySchema.parse(query);
      const rows = await prisma.supportRequest.findMany({
        where: status ? { status } : {},
        orderBy: { createdAt: 'desc' },
        take: 200,
      });
      const accounts = await prisma.user.findMany({
        where: { email: { in: rows.map((r) => r.email) }, deletedAt: null },
        select: { email: true },
      });
      const known = new Set(accounts.map((a) => a.email));
      return rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        status: r.status,
        email: r.email,
        message: r.message,
        hasAccount: known.has(r.email),
        createdAt: r.createdAt.toISOString(),
        resolvedAt: r.resolvedAt?.toISOString() ?? null,
      }));
    },

    async updateSupportRequest(id: string, body: unknown): Promise<void> {
      const { status } = supportRequestUpdateSchema.parse(body);
      const parsedId = z.uuid().safeParse(id);
      if (!parsedId.success) throw new AppError(404, 'NOT_FOUND', 'Request not found');
      const res = await prisma.supportRequest.updateMany({
        where: { id: parsedId.data },
        data: { status, resolvedAt: status === 'DONE' ? now() : null },
      });
      if (res.count === 0) throw new AppError(404, 'NOT_FOUND', 'Request not found');
    },

    async flags(): Promise<FeatureFlag[]> {
      const rows = await prisma.featureFlag.findMany({ orderBy: { key: 'asc' } });
      return rows.map((r) => ({ ...r, updatedAt: r.updatedAt.toISOString() }));
    },

    async setFlag(key: string, body: unknown): Promise<FeatureFlag> {
      const k = featureFlagKeySchema.parse(key);
      const input = featureFlagUpdateSchema.parse(body);
      const row = await prisma.featureFlag.upsert({
        where: { key: k },
        create: { key: k, enabled: input.enabled, description: input.description ?? null },
        update: {
          enabled: input.enabled,
          ...(input.description !== undefined ? { description: input.description } : {}),
        },
      });
      return { ...row, updatedAt: row.updatedAt.toISOString() };
    },

    async deleteFlag(key: string): Promise<void> {
      const k = featureFlagKeySchema.parse(key);
      await prisma.featureFlag.deleteMany({ where: { key: k } });
    },
  };
}

export type AdminService = ReturnType<typeof createAdminService>;
