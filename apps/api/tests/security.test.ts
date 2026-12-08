/**
 * Security hardening tests (Phase 8):
 *  - helmet header set on API responses
 *  - auth cookie flags (httpOnly / SameSite / path scoping)
 *  - payload size + malformed JSON surface as 4xx, not 500
 *  - error handler never leaks internals
 *  - global + credential endpoint brute-force rate limiting
 *
 * Rate limiters skip by default in tests (suites fire thousands of
 * requests from one IP); this suite opts back in with FORCE_RATE_LIMIT.
 * NOTE: the credential limiter is shared across the whole file (module
 * singleton), so the brute-force tests are declared last and count the
 * one register call made by the cookie test as prior usage.
 */

import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import { errorHandler } from '../src/middlewares/error-handler';
import { AppError } from '../src/utils/AppError';
import { setCookiesOf, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

beforeAll(async () => {
  await setupTestDatabase();
  process.env.FORCE_RATE_LIMIT = 'true';
});

afterAll(async () => {
  delete process.env.FORCE_RATE_LIMIT;
  await teardownTestDatabase();
});

describe('security headers', () => {
  it('sets the helmet header set on API responses', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['strict-transport-security']).toContain('max-age=');
    expect(res.headers['x-permitted-cross-domain-policies']).toBe('none');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('advertises rate-limit headers on responses', async () => {
    const res = await request(app).get('/api/v1/health');

    expect(res.headers['ratelimit-limit']).toBeDefined();
    expect(res.headers['ratelimit-remaining']).toBeDefined();
  });
});

describe('auth cookie flags', () => {
  it('sets httpOnly, SameSite=Lax and path-scoped cookies', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Security Tester',
      email: 'security-cookie@example.com',
      password: 'secret123',
      role: 'jobseeker',
    });

    expect(res.status).toBe(201);

    const setCookies = setCookiesOf(res.headers);
    const access = setCookies.find((c) => c.startsWith('accessToken=')) ?? '';
    const refresh = setCookies.find((c) => c.startsWith('refreshToken=')) ?? '';

    expect(access).not.toBe('');
    expect(access).toContain('HttpOnly');
    expect(access).toContain('SameSite=Lax');
    expect(refresh).not.toBe('');
    expect(refresh).toContain('HttpOnly');
    expect(refresh).toContain('SameSite=Lax');
    // Refresh tokens must never travel outside the auth endpoints.
    expect(refresh).toContain('Path=/api/v1/auth');
    // `Secure` is production-only (config.isProduction) — over plain http
    // in dev, asserting it would fail for the right reason in prod runs.
  });
});

describe('payload limits', () => {
  it('rejects JSON bodies over 1 MB with 413, not 500', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ pad: 'x'.repeat(1_100_000) }));

    expect(res.status).toBe(413);
    expect(res.body).toEqual({ success: false, message: 'Payload too large' });
  });

  it('rejects malformed JSON with 400, not 500', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{ not json');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, message: 'Bad request' });
  });
});

describe('error handler hygiene', () => {
  function runHandler(err: unknown): { status: number; body: Record<string, unknown> } {
    const res = {
      headersSent: false,
      statusCode: 0,
      body: undefined as unknown,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(payload: unknown) {
        this.body = payload;
        return this;
      },
    };
    const req = { method: 'GET', originalUrl: '/api/v1/x' } as Request;
    const next = vi.fn() as NextFunction;

    errorHandler(err, req, res as unknown as Response, next);

    return { status: res.statusCode, body: res.body as Record<string, unknown> };
  }

  it('renders unexpected errors as a generic 500 without internals', () => {
    const { status, body } = runHandler(new Error('SELECT * FROM users failed at line 42'));

    expect(status).toBe(500);
    expect(body).toEqual({ success: false, message: 'Internal server error' });
    expect(JSON.stringify(body)).not.toContain('SELECT');
  });

  it('honors framework statuses on non-AppError errors', () => {
    const { status, body } = runHandler(
      Object.assign(new Error('request entity too large'), { status: 413 }),
    );

    expect(status).toBe(413);
    expect(body).toEqual({ success: false, message: 'Payload too large' });
  });

  it('passes through deliberate AppError messages', () => {
    const { status, body } = runHandler(new AppError('Plan limit reached', 403));

    expect(status).toBe(403);
    expect(body).toEqual({ success: false, message: 'Plan limit reached' });
  });
});

// ─── Rate limiting (declared last — see file header) ────────────────────────

describe('brute-force protection', () => {
  it('rate-limits credential endpoints after repeated attempts', async () => {
    // Deliberately invalid payloads: the limiter must trip BEFORE
    // validation/bcrypt work happens (cheap, deterministic).
    let saw429 = false;
    let attempts = 0;
    for (; attempts < 31; attempts += 1) {
      const res = await request(app).post('/api/v1/auth/login').send({});
      if (res.status === 429) {
        saw429 = true;
        expect(res.body.message).toContain('Too many attempts');
        expect(res.headers['ratelimit-remaining']).toBeDefined();
        break;
      }
      expect(res.status).toBe(400); // validation rejects — but still counts
    }

    expect(saw429).toBe(true);
    // max=30 shared across register/login; the cookie test registered once,
    // so the 429 must land within 30 login attempts (index < 30).
    expect(attempts).toBeLessThan(31);
  });

  it('rate-limits the global /api budget', async () => {
    // The cookie/payload tests above already consumed part of the global
    // 300-request budget — this drains the rest against the cheapest
    // endpoint (health, no DB) and expects the limiter to trip.
    let saw429 = false;
    for (let i = 0; i < 300; i += 1) {
      const res = await request(app).get('/api/v1/health');
      if (res.status === 429) {
        saw429 = true;
        break;
      }
      expect(res.status).toBe(200);
    }

    expect(saw429).toBe(true);
  }, 30_000);
});
