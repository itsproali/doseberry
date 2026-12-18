import {
  ACCOUNT_ERROR_CODES,
  type AccountExport,
  DELETED_ACCOUNT_LABEL,
  deleteAccountSchema,
  EXPORT_FORMAT,
  type MeResponse,
} from '@doseberry/shared';

import type { PrismaClient } from '../../db/prisma';
import { fromDateOnly } from '../../lib/dates';
import { AppError } from '../../lib/errors';
import { PROVIDER_ENUM, PROVIDER_NAME, toAuthUser } from '../auth/auth.service';
import { type AppleTokenClient, type IdTokenVerifier, oauthInvalid } from '../auth/oauth';
import { verifyPassword } from '../auth/password';

/** Deleted accounts keep a row (other households' dose history points at it) with no email. */
const DELETED_EMAIL_DOMAIN = 'deleted.doseberry.invalid';
const anonymizedEmail = (userId: string) => `${userId}@${DELETED_EMAIL_DOMAIN}`;

/** How a person is shown to others: "Deleted account" once their account is gone. */
export const displayEmail = (email: string) =>
  email.endsWith(`@${DELETED_EMAIL_DOMAIN}`) ? DELETED_ACCOUNT_LABEL : email;

const accountNotFound = () => new AppError(404, 'NOT_FOUND', 'Account not found');

export function createUsersService(deps: {
  prisma: PrismaClient;
  emailEnabled: boolean;
  verifyIdToken: IdTokenVerifier;
  appleTokens: AppleTokenClient;
  now?: () => Date;
}) {
  const { prisma, emailEnabled, verifyIdToken, appleTokens, now = () => new Date() } = deps;

  return {
    async me(userId: string): Promise<MeResponse> {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          memberships: {
            where: { status: 'ACTIVE' },
            include: { household: { select: { name: true } } },
            orderBy: { joinedAt: 'asc' },
          },
          authIdentities: { select: { provider: true }, orderBy: { createdAt: 'asc' } },
        },
      });
      if (!user || user.deletedAt) throw accountNotFound();
      return {
        user: toAuthUser(user),
        signInMethods: {
          password: !!user.passwordHash,
          providers: [...new Set(user.authIdentities.map((i) => PROVIDER_NAME[i.provider]))],
        },
        emailEnabled,
        memberships: user.memberships.map((m) => ({
          householdId: m.householdId,
          householdName: m.household.name,
          role: m.role,
        })),
      };
    },

    /**
     * Core data export (PRD §16.13): the account and every household the person is in, with
     * archived records too. Other members are not identified.
     */
    async export(userId: string): Promise<AccountExport> {
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.deletedAt) throw accountNotFound();
      const memberships = await prisma.householdMember.findMany({
        where: { userId, status: 'ACTIVE' },
        orderBy: { joinedAt: 'asc' },
        include: {
          household: {
            include: {
              pets: { orderBy: { createdAt: 'asc' } },
              medications: { orderBy: { createdAt: 'asc' } },
              schedules: { orderBy: { createdAt: 'asc' } },
              doseEvents: { orderBy: { recordedAtUtc: 'asc' } },
            },
          },
        },
      });
      const iso = (d: Date | null) => d?.toISOString() ?? null;
      const day = (d: Date | null) => (d ? fromDateOnly(d) : null);

      return {
        format: EXPORT_FORMAT,
        exportedAt: now().toISOString(),
        account: {
          id: user.id,
          email: user.email,
          emailVerifiedAt: iso(user.emailVerifiedAt),
          createdAt: user.createdAt.toISOString(),
        },
        households: memberships.map(({ role, household: h }) => ({
          id: h.id,
          name: h.name,
          role,
          createdAt: h.createdAt.toISOString(),
          pets: h.pets.map((p) => ({
            id: p.id,
            name: p.name,
            species: p.species,
            birthDate: day(p.birthDate),
            notes: p.notes,
            archivedAt: iso(p.archivedAt),
            createdAt: p.createdAt.toISOString(),
          })),
          medications: h.medications.map((m) => ({
            id: m.id,
            petId: m.petId,
            name: m.name,
            strength: m.strength,
            form: m.form,
            instructions: m.instructions,
            notes: m.notes,
            startDate: fromDateOnly(m.startDate),
            endDate: day(m.endDate),
            archivedAt: iso(m.archivedAt),
          })),
          schedules: h.schedules.map((s) => ({
            id: s.id,
            medicationId: s.medicationId,
            timezone: s.timezone,
            localTimes: s.localTimes,
            recurrenceKind: s.recurrenceKind,
            weekdays: s.weekdays,
            everyNDays: s.everyNDays,
            startDate: fromDateOnly(s.startDate),
            endDate: day(s.endDate),
            active: s.active,
            version: s.version,
          })),
          doseEvents: h.doseEvents.map((e) => ({
            id: e.id,
            medicationId: e.medicationId,
            scheduleId: e.scheduleId,
            status: e.status,
            scheduledForUtc: e.scheduledForUtc.toISOString(),
            recordedAtUtc: e.recordedAtUtc.toISOString(),
            recordedByYou: e.recordedByUserId === userId,
            note: e.note,
            supersedesEventId: e.supersedesEventId,
          })),
        })),
      };
    },

    /**
     * Deletes the account now, after the password or a fresh Apple/Google sign-in to a linked
     * account is confirmed (PRD §8 "deletion request"):
     * - households the person owns are deleted with everything in them, for every member;
     * - they leave households they help in, where the doses they logged stay in the history,
     *   shown as "Deleted account";
     * - every session ends, codes and Apple/Google links are removed (Apple is told to revoke
     *   its link), and the email and password are wiped, so the address can sign up again.
     */
    async deleteAccount(userId: string, body: unknown): Promise<void> {
      const input = deleteAccountSchema.parse(body);
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { authIdentities: true },
      });
      if (!user || user.deletedAt) throw accountNotFound();
      if ('password' in input) {
        if (!user.passwordHash || !(await verifyPassword(user.passwordHash, input.password))) {
          throw new AppError(403, ACCOUNT_ERROR_CODES.PASSWORD_INCORRECT, 'Password is incorrect');
        }
      } else {
        const identity = await verifyIdToken(input.oauth);
        const provider = PROVIDER_ENUM[identity.provider];
        const matches = user.authIdentities.some(
          (i) => i.provider === provider && i.subject === identity.subject,
        );
        if (!matches) throw oauthInvalid();
      }

      // Outside the transaction: a slow or failing Apple call never blocks the deletion.
      if (appleTokens.enabled) {
        for (const i of user.authIdentities) {
          if (i.appleRefreshToken) await appleTokens.revoke(i.appleRefreshToken);
        }
      }

      await prisma.$transaction(async (tx) => {
        const owned = await tx.household.findMany({
          where: { ownerUserId: userId },
          select: { id: true },
        });
        const householdId = { in: owned.map((h) => h.id) };
        // Children first: medication, schedule and event links don't cascade on purpose.
        await tx.doseEvent.deleteMany({ where: { householdId } });
        await tx.medicationSchedule.deleteMany({ where: { householdId } });
        await tx.medication.deleteMany({ where: { householdId } });
        await tx.pet.deleteMany({ where: { householdId } });
        await tx.household.deleteMany({ where: { id: householdId } });

        await tx.invitation.deleteMany({ where: { createdByUserId: userId } });
        await tx.householdMember.deleteMany({ where: { userId } });
        await tx.session.deleteMany({ where: { userId } });
        await tx.emailCode.deleteMany({ where: { userId } });
        await tx.authIdentity.deleteMany({ where: { userId } });
        await tx.user.update({
          where: { id: userId },
          data: {
            email: anonymizedEmail(userId),
            passwordHash: null,
            emailVerifiedAt: null,
            deletedAt: now(),
          },
        });
      });
    },
  };
}

export type UsersService = ReturnType<typeof createUsersService>;
