import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

// Note: these tests never touch the database — server.ts (not app.ts)
// is what opens the DB connection.
const app = createApp();

describe('GET /api/v1/health', () => {
  it('returns the service health envelope', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(typeof res.body.data.uptime).toBe('number');
  });
});

describe('404 handling', () => {
  it('returns a structured error for unknown routes', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Route not found');
  });
});

describe('security headers', () => {
  it('sets helmet headers', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
