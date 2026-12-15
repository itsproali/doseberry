import {
  ACCOUNT_ERROR_CODES,
  AUTH_ERROR_CODES,
  type AuthResponse,
  type AuthUser,
  forgotPasswordSchema,
  loginSchema,
  RESET_CODE_TTL_MINUTES,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  VERIFY_CODE_TTL_MINUTES,
  verifyEmailSchema,
} from '@doseberry/shared';

import type { Env } from '../../config/env';
import type { PrismaClient } from '../../db/prisma';
import { Prisma } from '../../generated/prisma/client';
import { resetPasswordMessage, verifyEmailMessage } from '../../lib/email-templates';
import { AppError } from '../../lib/errors';
import type { Mailer } from '../../lib/mailer';
import { createOwnedHousehold } from '../households/households.service';
import { createEmailCodes, invalidCode } from './email-codes';
import { hashPassword, verifyAgainstDummy, verifyPassword } from './password';
import { generateRefreshToken, hashToken, signAccessToken } from './tokens';

type AuthServiceDeps = {
  prisma: PrismaClient;
  env: Pick<Env, 'JWT_SECRET' | 'ACCESS_TOKEN_TTL_SECONDS' | 'REFRESH_TOKEN_TTL_DAYS'>;
  mailer: Mailer;
  now?: () => Date;
};

type DeviceInfo = { platform?: string; model?: string } | undefined;

const invalidCredentials = () =>
  new AppError(401, AUTH_ERROR_CODES.INVALID_CREDENTIALS, 'Email or password is incorrect');

export const emailUnavailable = () =>
  new AppError(503, ACCOUNT_ERROR_CODES.EMAIL_UNAVAILABLE, 'Email isn’t available right now.');

const invalidRefreshToken = () =>
  new AppError(401, AUTH_ERROR_CODES.INVALID_REFRESH_TOKEN, 'Session expired, sign in again');

export function toAuthUser(user: {
  id: string;
  email: string;
  emailVerifiedAt: Date | null;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
  };
}

export function createAuthService({
  prisma,
  env,
  mailer,
  now = () => new Date(),
}: AuthServiceDeps) {
  const codes = createEmailCodes({ prisma, secret: env.JWT_SECRET, now });
  const refreshTtlMs = env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

  async function issueTokens(
    userId: string,
    sessionId: string,
    refreshToken: string,
    expiresAt: Date,
  ) {
    const access = await signAccessToken(
      { userId, sessionId },
      env.JWT_SECRET,
      env.ACCESS_TOKEN_TTL_SECONDS,
    );
    return {
      accessToken: access.token,
      accessTokenExpiresAt: access.expiresAt.toISOString(),
      refreshToken,
      refreshTokenExpiresAt: expiresAt.toISOString(),
    };
  }

  async function startSession(user: Parameters<typeof toAuthUser>[0], device: DeviceInfo) {
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + refreshTtlMs);
    const session = await prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: hashToken(refreshToken),
        expiresAt,
        devicePlatform: device?.platform,
        deviceName: device?.model,
      },
    });
    return {
      user: toAuthUser(user),
      tokens: await issueTokens(user.id, session.id, refreshToken, expiresAt),
    } satisfies AuthResponse;
  }

  return {
    async register(body: unknown): Promise<AuthResponse> {
      const input = registerSchema.parse(body);
      const passwordHash = await hashPassword(input.password);
      try {
        // Every new account starts as the owner of its own household (PRD §7).
        const user = await prisma.$transaction(async (tx) => {
          const created = await tx.user.create({ data: { email: input.email, passwordHash } });
          await createOwnedHousehold(tx, created.id);
          return created;
        });
        // The sign-up code skips the cooldown; a failed send can be retried from the app.
        if (mailer.enabled) {
          await codes
            .issue(user.id, 'VERIFY_EMAIL', VERIFY_CODE_TTL_MINUTES, { skipCooldown: true })
            .then((code) =>
              mailer.send(verifyEmailMessage(user.email, code, VERIFY_CODE_TTL_MINUTES)),
            )
            .catch(() => console.error('verify-email: sign-up send failed'));
        }
        return await startSession(user, input.device);
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new AppError(
            409,
            AUTH_ERROR_CODES.EMAIL_TAKEN,
            'An account with this email already exists',
          );
        }
        throw err;
      }
    },

    async login(body: unknown): Promise<AuthResponse> {
      const input = loginSchema.parse(body);
      const user = await prisma.user.findUnique({ where: { email: input.email } });

      if (!user || user.deletedAt || !user.passwordHash) {
        await verifyAgainstDummy(input.password);
        throw invalidCredentials();
      }
      if (!(await verifyPassword(user.passwordHash, input.password))) {
        throw invalidCredentials();
      }
      return startSession(user, input.device);
    },

    /** Rotates the refresh token: the presented token stops working once it is used. */
    async refresh(body: unknown): Promise<AuthResponse> {
      const { refreshToken } = refreshTokenSchema.parse(body);
      const oldHash = hashToken(refreshToken);
      const now = new Date();

      const session = await prisma.session.findUnique({
        where: { refreshTokenHash: oldHash },
        include: { user: true },
      });
      if (!session || session.revokedAt || session.expiresAt <= now || session.user.deletedAt) {
        throw invalidRefreshToken();
      }

      const nextToken = generateRefreshToken();
      const expiresAt = new Date(now.getTime() + refreshTtlMs);
      // Conditional update so two concurrent refreshes with the same token can't both succeed.
      const { count } = await prisma.session.updateMany({
        where: { id: session.id, refreshTokenHash: oldHash, revokedAt: null },
        data: { refreshTokenHash: hashToken(nextToken), expiresAt },
      });
      if (count !== 1) throw invalidRefreshToken();

      return {
        user: toAuthUser(session.user),
        tokens: await issueTokens(session.userId, session.id, nextToken, expiresAt),
      };
    },

    /** Emails a new verification code. No-op once verified. */
    async sendVerification(userId: string): Promise<void> {
      if (!mailer.enabled) throw emailUnavailable();
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || user.deletedAt || user.emailVerifiedAt) return;
      const code = await codes.issue(user.id, 'VERIFY_EMAIL', VERIFY_CODE_TTL_MINUTES);
      await mailer.send(verifyEmailMessage(user.email, code, VERIFY_CODE_TTL_MINUTES));
    },

    async verifyEmail(userId: string, body: unknown): Promise<AuthUser> {
      const { code } = verifyEmailSchema.parse(body);
      const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      if (user.emailVerifiedAt) return toAuthUser(user);
      const updated = await prisma.$transaction(async (tx) => {
        await codes.consume(tx, userId, 'VERIFY_EMAIL', code);
        return tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: now() } });
      });
      return toAuthUser(updated);
    },

    /**
     * Emails a reset code when the account exists. Answers the same either way, so it can't be
     * used to find out who has an account.
     */
    async forgotPassword(body: unknown): Promise<void> {
      const { email } = forgotPasswordSchema.parse(body);
      if (!mailer.enabled) throw emailUnavailable();
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user || user.deletedAt) return;
      try {
        const code = await codes.issue(user.id, 'RESET_PASSWORD', RESET_CODE_TTL_MINUTES);
        await mailer.send(resetPasswordMessage(user.email, code, RESET_CODE_TTL_MINUTES));
      } catch (err) {
        // A cooldown hit would reveal the account exists; the earlier code still works.
        if (err instanceof AppError && err.code === ACCOUNT_ERROR_CODES.CODE_COOLDOWN) return;
        throw err;
      }
    },

    /**
     * Sets a new password with an emailed code, signs out every device, and signs in here.
     * Proves the person reads the inbox, so the email also counts as verified.
     */
    async resetPassword(body: unknown): Promise<AuthResponse> {
      const input = resetPasswordSchema.parse(body);
      const user = await prisma.user.findUnique({ where: { email: input.email } });
      if (!user || user.deletedAt) {
        await verifyAgainstDummy(input.password);
        throw invalidCode();
      }
      const passwordHash = await hashPassword(input.password);
      const updated = await prisma.$transaction(async (tx) => {
        await codes.consume(tx, user.id, 'RESET_PASSWORD', input.code);
        await tx.session.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: now() },
        });
        return tx.user.update({
          where: { id: user.id },
          data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? now() },
        });
      });
      return startSession(updated, undefined);
    },

    /** Revokes the session. Always succeeds, so it reveals nothing about the token. */
    async logout(body: unknown): Promise<void> {
      const parsed = refreshTokenSchema.safeParse(body);
      if (!parsed.success) return;
      await prisma.session.updateMany({
        where: { refreshTokenHash: hashToken(parsed.data.refreshToken), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    },
  };
}

export type AuthService = ReturnType<typeof createAuthService>;
