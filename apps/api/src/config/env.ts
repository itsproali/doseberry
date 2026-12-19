import { z } from 'zod';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    DATABASE_URL: z.string().min(1),
    CORS_ORIGINS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      ),
    /** HMAC secret for access tokens. Generate with: openssl rand -base64 48 */
    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
    /** Max auth attempts per IP per 15 minutes (register, login, refresh). */
    AUTH_RATE_LIMIT: z.coerce.number().int().positive().default(20),
    /** Outbound email. `disabled` drops every message (default until Resend is set up). */
    EMAIL_PROVIDER: z.enum(['disabled', 'resend']).default('disabled'),
    RESEND_API_KEY: z.string().min(1).optional(),
    /** Sender, e.g. "Doseberry <doseberry@mdali.dev>". Required when EMAIL_PROVIDER=resend. */
    EMAIL_FROM: z.string().min(1).optional(),
    /**
     * Public website, e.g. https://doseberry.mdali.dev. Invite emails link to <APP_WEB_URL>/invite
     * when set (email apps don't open doseberry:// links); otherwise they use the app scheme.
     */
    APP_WEB_URL: z.url().optional(),
    /**
     * Reverse proxies in front of the API (Express `trust proxy` hop count). Set to 1 behind one
     * load balancer (Render, Fly, Railway, Cloud Run…) so rate limits see each client's IP rather
     * than the proxy's. 0 (default) when clients connect directly.
     */
    TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),
    /**
     * Google OAuth client ids whose ID tokens are accepted (comma-separated: the web client id
     * the app passes as webClientId, plus the iOS one). Empty turns Google sign-in off.
     */
    GOOGLE_CLIENT_IDS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((id) => id.trim())
          .filter(Boolean),
      ),
    /** Sign in with Apple: the app's bundle id, which Apple puts in the token's audience. */
    APPLE_BUNDLE_ID: z.string().min(1).default('com.doseberry.app'),
    /**
     * Optional Sign in with Apple key (Certificates, IDs & Profiles → Keys), used to revoke the
     * Apple link when an account is deleted. All three or none.
     */
    APPLE_TEAM_ID: z.string().min(1).optional(),
    APPLE_KEY_ID: z.string().min(1).optional(),
    /** The .p8 file's contents; `\n` escapes are accepted for one-line env values. */
    APPLE_PRIVATE_KEY: z.string().min(1).optional(),
    /**
     * Accounts allowed into /v1/admin (comma-separated emails). The account's email must also be
     * verified, so registering an admin's address without access to its inbox grants nothing.
     */
    ADMIN_EMAILS: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((email) => email.trim().toLowerCase())
          .filter(Boolean),
      ),
    /**
     * Newsletter: Resend segment new subscribers join (Resend → Audience → Segments). Signup
     * works whenever RESEND_API_KEY is set; without a segment, contacts just aren't grouped.
     */
    RESEND_SEGMENT_ID: z.string().min(1).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.EMAIL_PROVIDER !== 'resend') return;
    for (const key of ['RESEND_API_KEY', 'EMAIL_FROM'] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: `${key} is required when EMAIL_PROVIDER=resend`,
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment configuration:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
