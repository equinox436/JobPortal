/**
 * Authentication integration tests — full cookie-based JWT flow
 * against a real PostgreSQL test database.
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { User } from '../src/database/models';
import { cookieHeaderFor, getCookie, resetUsers, setCookiesOf, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

const REGISTER = {
  name: 'Asha Sharma',
  email: 'asha@example.com',
  password: 'secret123',
  role: 'jobseeker',
} as const;

beforeAll(async () => {
  await setupTestDatabase();
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetUsers();
});

describe('POST /api/v1/auth/register', () => {
  it('creates an account and sets httpOnly JWT cookies', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(REGISTER);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(REGISTER.email);
    expect(res.body.data.role).toBe('jobseeker');
    // Never leak credential material.
    expect(res.body.data).not.toHaveProperty('passwordHash');

    const setCookies = setCookiesOf(res.headers);
    expect(getCookie(setCookies, 'accessToken')).toBeTruthy();
    expect(getCookie(setCookies, 'refreshToken')).toBeTruthy();
    expect(setCookies.join(' ')).toContain('HttpOnly');
  });

  it('rejects duplicate email addresses with 409', async () => {
    await request(app).post('/api/v1/auth/register').send(REGISTER);
    const res = await request(app).post('/api/v1/auth/register').send(REGISTER);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects admin self-registration', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ ...REGISTER, role: 'admin' });
    expect(res.status).toBe(400);
  });

  it('enforces the password policy', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({ ...REGISTER, password: 'short' });
    expect(res.status).toBe(400);
    expect(res.body.errors?.[0]?.field).toBe('password');
  });
});

describe('POST /api/v1/auth/login', () => {
  it('rejects a wrong password with a generic 401', async () => {
    await request(app).post('/api/v1/auth/register').send(REGISTER);
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: REGISTER.email, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('rejects an unknown email with the same message (no user enumeration)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever123' });

    expect(res.status).toBe(401);
    expect(res.body.message).toBe('Invalid email or password');
  });

  it('logs in and returns the session via GET /auth/me', async () => {
    await request(app).post('/api/v1/auth/register').send(REGISTER);
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: REGISTER.email, password: REGISTER.password });
    expect(login.status).toBe(200);

    const cookies = cookieHeaderFor(setCookiesOf(login.headers), ['accessToken', 'refreshToken']);
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);

    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(REGISTER.email);
  });

  it('blocks suspended accounts with 403', async () => {
    await request(app).post('/api/v1/auth/register').send(REGISTER);
    await User.update({ status: 'suspended' }, { where: { email: REGISTER.email } });

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: REGISTER.email, password: REGISTER.password });

    expect(res.status).toBe(403);
    expect(res.body.message).toContain('suspended');
  });
});

describe('GET /api/v1/auth/me', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects an invalid access token', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', 'accessToken=not-a-jwt');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/v1/auth/refresh', () => {
  it('rotates the token pair', async () => {
    const register = await request(app).post('/api/v1/auth/register').send(REGISTER);
    const originalRefresh = getCookie(setCookiesOf(register.headers), 'refreshToken');
    expect(originalRefresh).toBeTruthy();

    const res = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', `refreshToken=${originalRefresh}`);

    expect(res.status).toBe(200);
    const rotated = getCookie(setCookiesOf(res.headers), 'refreshToken');
    expect(rotated).toBeTruthy();
    expect(rotated).not.toBe(originalRefresh); // rotation happened

    // New access token works.
    const newAccess = getCookie(setCookiesOf(res.headers), 'accessToken');
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', `accessToken=${newAccess}`);
    expect(me.status).toBe(200);
  });

  it('rejects a missing or garbage refresh token', async () => {
    expect((await request(app).post('/api/v1/auth/refresh')).status).toBe(401);
    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', 'refreshToken=garbage');
    expect(res.status).toBe(401);
  });

  it('rejects a refresh token revoked by logout', async () => {
    const register = await request(app).post('/api/v1/auth/register').send(REGISTER);
    const refresh = getCookie(setCookiesOf(register.headers), 'refreshToken');

    await request(app).post('/api/v1/auth/logout').set('Cookie', `refreshToken=${refresh}`);

    const res = await request(app).post('/api/v1/auth/refresh').set('Cookie', `refreshToken=${refresh}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toContain('revoked');
  });
});

describe('POST /api/v1/auth/logout', () => {
  it('clears both auth cookies', async () => {
    const register = await request(app).post('/api/v1/auth/register').send(REGISTER);
    const refresh = getCookie(setCookiesOf(register.headers), 'refreshToken');

    const res = await request(app).post('/api/v1/auth/logout').set('Cookie', `refreshToken=${refresh}`);

    expect(res.status).toBe(200);
    const setCookies = setCookiesOf(res.headers).join(' ');
    expect(setCookies).toContain('accessToken=;');
    expect(setCookies).toContain('refreshToken=;');
  });
});

describe('role-based access control', () => {
  it('blocks non-admin users from admin endpoints (403)', async () => {
    const register = await request(app).post('/api/v1/auth/register').send(REGISTER);
    const access = getCookie(setCookiesOf(register.headers), 'accessToken');

    const res = await request(app).get('/api/v1/admin/dashboard').set('Cookie', `accessToken=${access}`);
    expect(res.status).toBe(403);
  });

  it('allows admin users past the role guard', async () => {
    // Register normally, then promote the account to admin in the database.
    await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Admin User', email: 'admin@example.com', password: 'secret123', role: 'jobseeker' });
    await User.update({ role: 'admin' }, { where: { email: 'admin@example.com' } });

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@example.com', password: 'secret123' });
    expect(login.status).toBe(200);

    const access = getCookie(setCookiesOf(login.headers), 'accessToken');
    const res = await request(app).get('/api/v1/admin/dashboard').set('Cookie', `accessToken=${access}`);
    expect(res.status).toBe(200); // real admin endpoint (Phase 7) — passes RBAC
  });
});
