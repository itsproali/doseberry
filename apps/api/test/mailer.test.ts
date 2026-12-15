import { describe, expect, it, vi } from 'vitest';

import { loadEnv } from '../src/config/env';
import { createMailer } from '../src/lib/mailer';

const baseEnv = {
  DATABASE_URL: 'postgresql://localhost/x',
  JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
};
const message = { to: 'a@example.com', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi', tag: 'test' };

describe('mailer', () => {
  it('is disabled by default and sends nothing', async () => {
    const fetchImpl = vi.fn<typeof fetch>();
    const mailer = createMailer(loadEnv(baseEnv), fetchImpl);
    expect(mailer.enabled).toBe(false);
    await mailer.send(message);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('requires a key and sender when Resend is selected', () => {
    expect(() => loadEnv({ ...baseEnv, EMAIL_PROVIDER: 'resend' })).toThrow(/RESEND_API_KEY/);
  });

  it('posts to Resend when enabled', async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 200 }));
    const env = loadEnv({
      ...baseEnv,
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test',
      EMAIL_FROM: 'Doseberry <hi@example.com>',
    });
    const mailer = createMailer(env, fetchImpl);
    await mailer.send(message);
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://api.resend.com/emails',
      expect.objectContaining({ method: 'POST' }),
    );
  });
});
