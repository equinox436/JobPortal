/**
 * Users module integration tests (GET/PATCH /api/v1/users/me).
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { cookieHeaderFor, resetUsers, setCookiesOf, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

const REGISTER = {
  name: 'Bikash Thapa',
  email: 'bikash@example.com',
  password: 'secret123',
  role: 'jobseeker',
} as const;

let authCookie = '';

beforeAll(async () => {
  await setupTestDatabase();
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetUsers();
  const register = await request(app).post('/api/v1/auth/register').send(REGISTER);
  authCookie = cookieHeaderFor(setCookiesOf(register.headers), ['accessToken']);
});

describe('GET /api/v1/users/me', () => {
  it('returns the current user profile', async () => {
    const res = await request(app).get('/api/v1/users/me').set('Cookie', authCookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      email: REGISTER.email,
      name: REGISTER.name,
      role: 'jobseeker',
      status: 'active',
    });
    expect(res.body.data).toHaveProperty('id');
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/users/me');
    expect(res.status).toBe(401);
  });
});

describe('PATCH /api/v1/users/me', () => {
  it('updates the name', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', authCookie)
      .send({ name: 'Bikash T.' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Bikash T.');
  });

  it('updates the avatar URL', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', authCookie)
      .send({ avatarUrl: 'https://example.com/avatar.png' });

    expect(res.status).toBe(200);
    expect(res.body.data.avatarUrl).toBe('https://example.com/avatar.png');
  });

  it('rejects an empty update', async () => {
    const res = await request(app).patch('/api/v1/users/me').set('Cookie', authCookie).send({});
    expect(res.status).toBe(400);
  });

  it('rejects an invalid avatar URL', async () => {
    const res = await request(app)
      .patch('/api/v1/users/me')
      .set('Cookie', authCookie)
      .send({ avatarUrl: 'not-a-url' });
    expect(res.status).toBe(400);
    expect(res.body.errors?.[0]?.field).toBe('avatarUrl');
  });

  it('requires authentication', async () => {
    const res = await request(app).patch('/api/v1/users/me').send({ name: 'Nope' });
    expect(res.status).toBe(401);
  });
});
