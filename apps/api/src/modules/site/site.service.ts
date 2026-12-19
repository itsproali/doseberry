import {
  type FeatureFlagsResponse,
  newsletterSignupSchema,
  supportRequestSchema,
} from '@doseberry/shared';

import type { PrismaClient } from '../../db/prisma';
import { AppError } from '../../lib/errors';
import type { Newsletter } from '../../lib/newsletter';

/** Public endpoints the website calls: support/deletion requests, newsletter, feature flags. */
export function createSiteService(deps: { prisma: PrismaClient; newsletter: Newsletter }) {
  const { prisma, newsletter } = deps;

  return {
    async createSupportRequest(body: unknown): Promise<void> {
      const input = supportRequestSchema.parse(body);
      // Bots fill the hidden field: accept and drop, so they learn nothing.
      if (input.website) return;
      // One open request per address and kind is enough; repeats don't pile up.
      const open = await prisma.supportRequest.findFirst({
        where: { email: input.email, kind: input.kind, status: 'OPEN' },
        select: { id: true },
      });
      if (open) return;
      await prisma.supportRequest.create({
        data: { kind: input.kind, email: input.email, message: input.message || null },
      });
    },

    async subscribe(body: unknown): Promise<void> {
      const input = newsletterSignupSchema.parse(body);
      if (input.website) return;
      if (!newsletter.enabled) {
        throw new AppError(503, 'NEWSLETTER_UNAVAILABLE', 'The newsletter isn’t open yet');
      }
      try {
        await newsletter.subscribe(input.email);
      } catch {
        throw new AppError(502, 'NEWSLETTER_FAILED', 'Couldn’t sign you up, try again later');
      }
    },

    async flags(): Promise<FeatureFlagsResponse> {
      const rows = await prisma.featureFlag.findMany({
        where: { enabled: true },
        select: { key: true },
      });
      return Object.fromEntries(rows.map((r) => [r.key, true as const]));
    },
  };
}

export type SiteService = ReturnType<typeof createSiteService>;
