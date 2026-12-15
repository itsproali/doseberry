import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createApp } from '../src/app';

const app = createApp({ env: { NODE_ENV: 'test', CORS_ORIGINS: [] } });

describe('GET /v1/health', () => {
  it('responds ok without a database', async () => {
    const res = await request(app).get('/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'skipped' });
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('returns a stable error shape for unknown routes', async () => {
    const res = await request(app).get('/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
