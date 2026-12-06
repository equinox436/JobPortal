/**
 * Phase 4 — companies module tests (creation, directory, moderation).
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { makeCompany, makeUser, type TestUser } from './helpers/fixtures';
import { resetDatabase, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

let employer: TestUser;
let otherEmployer: TestUser;
let jobseeker: TestUser;
let admin: TestUser;

beforeAll(async () => {
  await setupTestDatabase();
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  employer = await makeUser({ role: 'employer', name: 'Owner' });
  otherEmployer = await makeUser({ role: 'employer', name: 'Other Employer' });
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Job Seeker' });
  admin = await makeUser({ role: 'admin', name: 'Admin' });
});

const NEW_COMPANY = {
  name: 'Acme Corp',
  description: 'We build nice things.',
  website: 'https://acme.example.com',
  industry: 'Software',
  location: 'Kathmandu',
};

describe('POST /api/v1/companies', () => {
  it('creates a pending company with a generated slug', async () => {
    const res = await request(app)
      .post('/api/v1/companies')
      .set('Cookie', employer.cookie)
      .send(NEW_COMPANY);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'Acme Corp', status: 'pending', slug: 'acme-corp' });
    expect(res.body.data.createdBy).toBe(employer.id);
    expect(res.body.message).toContain('pending');
  });

  it('allows only one company per employer', async () => {
    await request(app).post('/api/v1/companies').set('Cookie', employer.cookie).send(NEW_COMPANY);
    const second = await request(app)
      .post('/api/v1/companies')
      .set('Cookie', employer.cookie)
      .send({ name: 'Acme Two' });

    expect(second.status).toBe(409);
  });

  it('is forbidden for jobseekers and anonymous visitors', async () => {
    const asJobseeker = await request(app)
      .post('/api/v1/companies')
      .set('Cookie', jobseeker.cookie)
      .send(NEW_COMPANY);
    expect(asJobseeker.status).toBe(403);

    const anon = await request(app).post('/api/v1/companies').send(NEW_COMPANY);
    expect(anon.status).toBe(401);
  });

  it('validates required fields', async () => {
    const res = await request(app).post('/api/v1/companies').set('Cookie', employer.cookie).send({});
    expect(res.status).toBe(400);
    expect(res.body.errors?.[0]?.field).toBe('name');
  });
});

describe('GET /api/v1/companies', () => {
  it('lists only active companies publicly', async () => {
    await makeCompany(employer, { name: 'Visible Ltd', status: 'active' });
    await makeCompany(otherEmployer, { name: 'Hidden Ltd', status: 'pending' });

    const res = await request(app).get('/api/v1/companies');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].name).toBe('Visible Ltd');
    expect(res.body.data.meta.total).toBe(1);
  });

  it('supports keyword search', async () => {
    await makeCompany(employer, { name: 'Alpha Works', status: 'active' });
    await makeCompany(otherEmployer, { name: 'Beta Solutions', status: 'active' });

    const res = await request(app).get('/api/v1/companies').query({ q: 'alpha' });
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].name).toBe('Alpha Works');
  });
});

describe('GET /api/v1/companies/:id', () => {
  it('hides pending companies from the public but shows them to the owner', async () => {
    const company = await makeCompany(employer, { name: 'Pending Co', status: 'pending' });

    const anon = await request(app).get(`/api/v1/companies/${company.id}`);
    expect(anon.status).toBe(404);

    const owner = await request(app)
      .get(`/api/v1/companies/${company.id}`)
      .set('Cookie', employer.cookie);
    expect(owner.status).toBe(200);
    expect(owner.body.data.status).toBe('pending');
  });

  it('404s for unknown ids', async () => {
    const res = await request(app).get('/api/v1/companies/00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
  });

  it('resolves an active company by slug', async () => {
    const company = await makeCompany(employer, { name: 'Slug Ready', status: 'active' });

    const res = await request(app).get(`/api/v1/companies/${company.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(company.id);
  });

  it('404s instead of 500 on non-uuid params', async () => {
    const res = await request(app).get('/api/v1/companies/not-a-uuid');
    expect(res.status).toBe(404);
  });
});

describe('GET /api/v1/companies/mine', () => {
  it('returns the caller own company, or null', async () => {
    const none = await request(app).get('/api/v1/companies/mine').set('Cookie', employer.cookie);
    expect(none.status).toBe(200);
    expect(none.body.data).toBeNull();

    const company = await makeCompany(employer, { name: 'Mine Ltd' });
    const some = await request(app).get('/api/v1/companies/mine').set('Cookie', employer.cookie);
    expect(some.body.data.id).toBe(company.id);
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/companies/mine');
    expect(res.status).toBe(401);
  });
});

describe('PATCH /api/v1/companies/:id', () => {
  it('lets the owner edit basic fields', async () => {
    const company = await makeCompany(employer, { name: 'Old Name' });

    const res = await request(app)
      .patch(`/api/v1/companies/${company.id}`)
      .set('Cookie', employer.cookie)
      .send({ name: 'New Name', location: 'Lalitpur' });

    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('New Name');
    expect(res.body.data.location).toBe('Lalitpur');
  });

  it('blocks non-owners', async () => {
    const company = await makeCompany(employer);

    const res = await request(app)
      .patch(`/api/v1/companies/${company.id}`)
      .set('Cookie', otherEmployer.cookie)
      .send({ name: 'Hijacked' });

    expect(res.status).toBe(403);
  });

  it('blocks owners from changing verification status', async () => {
    const company = await makeCompany(employer, { status: 'pending' });

    const res = await request(app)
      .patch(`/api/v1/companies/${company.id}`)
      .set('Cookie', employer.cookie)
      .send({ status: 'active' });

    expect(res.status).toBe(403);
    expect(res.body.message).toContain('admins');
  });
});

describe('POST /api/v1/companies/:id/verify', () => {
  it('lets admins verify a pending company', async () => {
    const company = await makeCompany(employer, { name: 'Verify Me', status: 'pending' });

    const res = await request(app)
      .post(`/api/v1/companies/${company.id}/verify`)
      .set('Cookie', admin.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('active');

    // Now visible in the public directory.
    const list = await request(app).get('/api/v1/companies');
    expect(list.body.data.items.map((c: { name: string }) => c.name)).toContain('Verify Me');
  });

  it('is forbidden for employers', async () => {
    const company = await makeCompany(otherEmployer, { status: 'pending' });

    const res = await request(app)
      .post(`/api/v1/companies/${company.id}/verify`)
      .set('Cookie', employer.cookie);

    expect(res.status).toBe(403);
  });

  it('requires authentication', async () => {
    const company = await makeCompany(employer, { status: 'pending' });
    const res = await request(app).post(`/api/v1/companies/${company.id}/verify`);
    expect(res.status).toBe(401);
  });
});
