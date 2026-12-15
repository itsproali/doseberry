import type { Env } from '../config/env';

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Non-sensitive label for logs/metrics, e.g. "verify-email". Never put PII here. */
  tag: string;
};

export type Mailer = {
  readonly enabled: boolean;
  send(message: EmailMessage): Promise<void>;
};

type MailerEnv = Pick<Env, 'EMAIL_PROVIDER' | 'RESEND_API_KEY' | 'EMAIL_FROM'>;

/** Drops every message. Used until a provider is configured. */
export const disabledMailer: Mailer = {
  enabled: false,
  async send() {},
};

/** Resend REST API (https://resend.com/docs/api-reference/emails/send-email). */
function createResendMailer(apiKey: string, from: string, fetchImpl: typeof fetch): Mailer {
  return {
    enabled: true,
    async send({ to, subject, html, text, tag }) {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [to],
          subject,
          html,
          text,
          tags: [{ name: 'type', value: tag }],
        }),
      });
      if (!res.ok) {
        // Status only: the response body may echo the recipient address.
        throw new Error(`Resend rejected "${tag}" email with status ${res.status}`);
      }
    },
  };
}

export function createMailer(env: MailerEnv, fetchImpl: typeof fetch = fetch): Mailer {
  if (env.EMAIL_PROVIDER === 'resend' && env.RESEND_API_KEY && env.EMAIL_FROM) {
    return createResendMailer(env.RESEND_API_KEY, env.EMAIL_FROM, fetchImpl);
  }
  return disabledMailer;
}
