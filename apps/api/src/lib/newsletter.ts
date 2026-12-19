import type { Env } from '../config/env';

export type Newsletter = {
  readonly enabled: boolean;
  subscribe(email: string): Promise<void>;
};

/** Resend contacts (https://resend.com/docs/api-reference/contacts/create-contact). */
export function createNewsletter(
  env: Pick<Env, 'RESEND_API_KEY' | 'RESEND_SEGMENT_ID'>,
  fetchImpl: typeof fetch = fetch,
): Newsletter {
  const apiKey = env.RESEND_API_KEY;
  if (!apiKey) return { enabled: false, async subscribe() {} };
  return {
    enabled: true,
    async subscribe(email) {
      const res = await fetchImpl('https://api.resend.com/contacts', {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          unsubscribed: false,
          ...(env.RESEND_SEGMENT_ID ? { segments: [{ id: env.RESEND_SEGMENT_ID }] } : {}),
        }),
      });
      // Already subscribed is fine: the person sees the same "You're in".
      if (!res.ok && res.status !== 409) {
        // Status only: the response body may echo the address.
        throw new Error(`Resend rejected a newsletter signup with status ${res.status}`);
      }
    },
  };
}
