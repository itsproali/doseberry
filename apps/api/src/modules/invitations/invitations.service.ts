import { createHash, randomBytes } from 'node:crypto';

import {
  ACCESS_ERROR_CODES,
  type CreatedInvitation,
  createInvitationSchema,
  type HouseholdSummary,
  INVITE_ERROR_CODES,
  INVITE_TTL_DAYS,
  type Invitation,
  type InvitationPreview,
  MAX_CAREGIVERS,
  MAX_PENDING_INVITES,
  inviteTokenBodySchema,
  inviteWebUrl,
} from '@doseberry/shared';

import type { PrismaClient } from '../../db/prisma';
import type { Invitation as InvitationRow } from '../../generated/prisma/client';
import { inviteMessage } from '../../lib/email-templates';
import { AppError } from '../../lib/errors';
import type { Mailer } from '../../lib/mailer';
import { emailUnavailable } from '../auth/auth.service';
import { notFound, requireAccessTo, requireMembership } from '../households/access';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

type RowWithCreator = InvitationRow & { createdBy: { id: string; email: string } };

function toInvitation(row: RowWithCreator): Invitation {
  return {
    id: row.id,
    householdId: row.householdId,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  };
}

/** One answer for unknown, expired, used and revoked links, so tokens can't be probed. */
const invalidInvite = () =>
  new AppError(
    410,
    INVITE_ERROR_CODES.INVITE_INVALID,
    'This invite link has expired or was already used.',
  );

const caregiverLimit = () =>
  new AppError(
    409,
    INVITE_ERROR_CODES.CAREGIVER_LIMIT,
    `A household can have up to ${MAX_CAREGIVERS} caregivers.`,
  );

const withCreator = { createdBy: { select: { id: true, email: true } } } as const;

export function createInvitationsService({
  prisma,
  now = () => new Date(),
  mailer,
  webUrl,
}: {
  prisma: PrismaClient;
  now?: () => Date;
  mailer: Mailer;
  /** Public site for links in invite emails; the app scheme when unset. */
  webUrl?: string;
}) {
  const pendingWhere = (householdId: string) => ({
    householdId,
    acceptedAt: null,
    revokedAt: null,
    expiresAt: { gt: now() },
  });

  const activeCaregivers = (householdId: string) =>
    prisma.householdMember.count({
      where: { householdId, role: 'CAREGIVER', status: 'ACTIVE' },
    });

  /** A usable invite for a token, or INVITE_INVALID. */
  async function findUsable(body: unknown) {
    const parsed = inviteTokenBodySchema.safeParse(body);
    if (!parsed.success) throw invalidInvite();
    const row = await prisma.invitation.findUnique({
      where: { tokenHash: hashToken(parsed.data.token) },
      include: { ...withCreator, household: { select: { name: true } } },
    });
    if (!row || row.acceptedAt || row.revokedAt || row.expiresAt <= now()) throw invalidInvite();
    return row;
  }

  return {
    /**
     * Owner only. The token is returned once; only its hash is stored. With an email, the link
     * is also emailed (PRD §7 "enters an invitee email or shares a link"). Whoever opens the
     * link can accept it, as with a shared link.
     */
    async create(userId: string, householdId: string, body?: unknown): Promise<CreatedInvitation> {
      const email = createInvitationSchema.parse(body)?.email;
      await requireMembership(prisma, userId, householdId, { role: 'OWNER' });
      if (email && !mailer.enabled) throw emailUnavailable();
      const [pending, caregivers] = await Promise.all([
        prisma.invitation.count({ where: pendingWhere(householdId) }),
        activeCaregivers(householdId),
      ]);
      if (caregivers >= MAX_CAREGIVERS) throw caregiverLimit();
      if (pending >= MAX_PENDING_INVITES) {
        throw new AppError(
          409,
          INVITE_ERROR_CODES.CAREGIVER_LIMIT,
          `Revoke an open invite first (up to ${MAX_PENDING_INVITES} at a time).`,
        );
      }
      const token = randomBytes(32).toString('base64url');
      const row = await prisma.invitation.create({
        data: {
          householdId,
          role: 'CAREGIVER',
          invitedEmail: email,
          tokenHash: hashToken(token),
          expiresAt: new Date(now().getTime() + INVITE_TTL_DAYS * 86_400_000),
          createdByUserId: userId,
        },
        include: { ...withCreator, household: { select: { name: true } } },
      });
      if (email) {
        try {
          await mailer.send(
            inviteMessage({
              to: email,
              inviterEmail: row.createdBy.email,
              householdName: row.household.name,
              link: inviteWebUrl(token, webUrl),
              ttlDays: INVITE_TTL_DAYS,
            }),
          );
        } catch (err) {
          // Unsent, the invite would only block a slot: take it back.
          await prisma.invitation.update({ where: { id: row.id }, data: { revokedAt: now() } });
          throw err;
        }
      }
      return { ...toInvitation(row), token, emailed: !!email };
    },

    /** Open invites, owner only. */
    async listPending(userId: string, householdId: string): Promise<Invitation[]> {
      await requireMembership(prisma, userId, householdId, { role: 'OWNER' });
      const rows = await prisma.invitation.findMany({
        where: pendingWhere(householdId),
        include: withCreator,
        orderBy: { createdAt: 'desc' },
      });
      return rows.map(toInvitation);
    },

    async revoke(userId: string, invitationId: string): Promise<void> {
      const row = await prisma.invitation.findUnique({ where: { id: invitationId } });
      const hidden = () => notFound('Invite not found');
      if (!row) throw hidden();
      await requireAccessTo(prisma, userId, row.householdId, hidden, { owner: true });
      if (row.revokedAt || row.acceptedAt) return;
      await prisma.invitation.update({ where: { id: row.id }, data: { revokedAt: now() } });
    },

    /** What the link is for, shown before signing in. Rate-limited at the route. */
    async preview(body: unknown): Promise<InvitationPreview> {
      const row = await findUsable(body);
      return {
        householdName: row.household.name,
        invitedBy: row.createdBy.email,
        expiresAt: row.expiresAt.toISOString(),
      };
    },

    /** Joins the household as a caregiver. Single use: the claim is a conditional update. */
    async accept(userId: string, body: unknown): Promise<HouseholdSummary> {
      const invite = await findUsable(body);
      const existing = await prisma.householdMember.findUnique({
        where: { householdId_userId: { householdId: invite.householdId, userId } },
      });
      if (existing?.status === 'ACTIVE') {
        throw new AppError(
          409,
          INVITE_ERROR_CODES.ALREADY_MEMBER,
          'You’re already in this household.',
          { householdId: invite.householdId },
        );
      }

      await prisma.$transaction(async (tx) => {
        const claimed = await tx.invitation.updateMany({
          where: { id: invite.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: now() } },
          data: { acceptedAt: now() },
        });
        if (claimed.count !== 1) throw invalidInvite();
        const caregivers = await tx.householdMember.count({
          where: { householdId: invite.householdId, role: 'CAREGIVER', status: 'ACTIVE' },
        });
        if (caregivers >= MAX_CAREGIVERS) throw caregiverLimit();
        await tx.householdMember.upsert({
          where: { householdId_userId: { householdId: invite.householdId, userId } },
          // Someone removed earlier can rejoin with a new invite.
          update: { status: 'ACTIVE', role: 'CAREGIVER', joinedAt: now() },
          create: { householdId: invite.householdId, userId, role: invite.role },
        });
      });
      return { id: invite.householdId, name: invite.household.name, role: 'CAREGIVER' };
    },

    /**
     * Owners remove caregivers; caregivers can remove themselves (leave). Takes effect on the
     * removed person's next request, since every route checks membership (PRD §8).
     */
    async removeMember(userId: string, householdId: string, memberId: string): Promise<void> {
      const { role } = await requireMembership(prisma, userId, householdId);
      if (memberId !== userId && role !== 'OWNER') {
        throw new AppError(
          403,
          ACCESS_ERROR_CODES.FORBIDDEN,
          'Only the household owner can do this',
        );
      }
      const member = await prisma.householdMember.findUnique({
        where: { householdId_userId: { householdId, userId: memberId } },
      });
      if (!member || member.status !== 'ACTIVE') throw notFound('Member not found');
      if (member.role === 'OWNER') {
        throw new AppError(
          409,
          INVITE_ERROR_CODES.OWNER_REQUIRED,
          'The owner can’t be removed from their household.',
        );
      }
      await prisma.householdMember.update({
        where: { householdId_userId: { householdId, userId: memberId } },
        data: { status: 'REVOKED' },
      });
    },
  };
}

export type InvitationsService = ReturnType<typeof createInvitationsService>;
