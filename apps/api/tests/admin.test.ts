/**
 * Phase 7 — admin console tests (dashboard, user moderation, the
 * verification queue, and job moderation).
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { makeApplication, makeCompany, makeJob, makeUser, type TestUser } from './helpers/fixtures';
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
  otherEmployer = await makeUser({ role: 'employer', name: 'Rival Owner' });
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Ada Seeker' });
  admin = await makeUser({ role: 'admin', name: 'Platform Admin' });
});

describe('GET /api/v1/admin/dashboard', () => {
  it('returns platform totals, recent users, and the pending queue', async () => {
    const company = await makeCompany(employer, { name: 'Active Co', status: 'active' });
    await makeCompany(otherEmployer, { name: 'Waiting Co', status: 'pending' });
    const job = await makeJob(company, employer, { status: 'published', publishedAt: new Date() });
    await makeApplication(job, jobseeker);

    const res = await request(app).get('/api/v1/admin/dashboard').set('Cookie', admin.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.stats.totals).toMatchObject({
      users: 4,
      jobseekers: 1,
      employers: 2,
      admins: 1,
      companies: 2,
      pendingCompanies: 1,
      jobs: 1,
      publishedJobs: 1,
      applications: 1,
      hires: 0,
      revenue: 0,
    });
    expect(res.body.data.stats.funnel.applied).toBe(1);
    expect(res.body.data.recentUsers.length).toBeGreaterThan(0);
    expect(res.body.data.recentUsers[0]).not.toHaveProperty('passwordHash');
    expect(res.body.data.pendingCompanies.map((c: { name: string }) => c.name)).toEqual(['Waiting Co']);
  });

  it('is admin-only', async () => {
    const asEmployer = await request(app).get('/api/v1/admin/dashboard').set('Cookie', employer.cookie);
    expect(asEmployer.status).toBe(403);

    const anon = await request(app).get('/api/v1/admin/dashboard');
    expect(anon.status).toBe(401);
  });
});

describe('GET /api/v1/admin/users', () => {
  it('filters by role and keyword, with pagination meta', async () => {
    await makeUser({ role: 'jobseeker', name: 'Alpha Seeker' });
    await makeUser({ role: 'jobseeker', name: 'Beta Seeker' });

    const byRole = await request(app)
      .get('/api/v1/admin/users')
      .query({ role: 'jobseeker' })
      .set('Cookie', admin.cookie);
    expect(byRole.status).toBe(200);
    // fixture jobseeker + the two created above
    expect(byRole.body.data.items).toHaveLength(3);
    expect(byRole.body.data.meta).toMatchObject({ total: 3, page: 1 });

    const byQuery = await request(app)
      .get('/api/v1/admin/users')
      .query({ q: 'alpha' })
      .set('Cookie', admin.cookie);
    expect(byQuery.body.data.items).toHaveLength(1);
    expect(byQuery.body.data.items[0].name).toBe('Alpha Seeker');
    expect(byQuery.body.data.items[0]).not.toHaveProperty('passwordHash');
  });

  it('is admin-only', async () => {
    const res = await request(app).get('/api/v1/admin/users').set('Cookie', jobseeker.cookie);
    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/v1/admin/users/:id/status', () => {
  it('suspends an account (login blocked) and reactivates it', async () => {
    const email = 'suspend-me@example.com';
    const registered = await request(app).post('/api/v1/auth/register').send({
      name: 'Suspend Me',
      email,
      password: 'Password123!',
      role: 'jobseeker',
    });
    expect(registered.status).toBe(201);

    const listed = await request(app)
      .get('/api/v1/admin/users')
      .query({ q: 'suspend-me' })
      .set('Cookie', admin.cookie);
    const targetId = listed.body.data.items[0].id as string;

    const suspended = await request(app)
      .patch(`/api/v1/admin/users/${targetId}/status`)
      .set('Cookie', admin.cookie)
      .send({ status: 'suspended' });
    expect(suspended.status).toBe(200);
    expect(suspended.body.data.status).toBe('suspended');

    const blocked = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123!' });
    expect(blocked.status).toBe(403);

    await request(app)
      .patch(`/api/v1/admin/users/${targetId}/status`)
      .set('Cookie', admin.cookie)
      .send({ status: 'active' });
    const allowed = await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123!' });
    expect(allowed.status).toBe(200);
  });

  it('refuses to suspend the admin’s own account', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/users/${admin.id}/status`)
      .set('Cookie', admin.cookie)
      .send({ status: 'suspended' });
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('your own account');
  });

  it('404s unknown or malformed ids', async () => {
    const unknown = await request(app)
      .patch('/api/v1/admin/users/00000000-0000-4000-8000-000000000000/status')
      .set('Cookie', admin.cookie)
      .send({ status: 'suspended' });
    expect(unknown.status).toBe(404);

    const malformed = await request(app)
      .patch('/api/v1/admin/users/not-a-uuid/status')
      .set('Cookie', admin.cookie)
      .send({ status: 'suspended' });
    expect(malformed.status).toBe(404);
  });

  it('validates the status value', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/users/${jobseeker.id}/status`)
      .set('Cookie', admin.cookie)
      .send({ status: 'deleted' });
    expect(res.status).toBe(400);
  });

  it('is admin-only', async () => {
    const res = await request(app)
      .patch(`/api/v1/admin/users/${jobseeker.id}/status`)
      .set('Cookie', employer.cookie)
      .send({ status: 'suspended' });
    expect(res.status).toBe(403);
  });
});

describe('GET /api/v1/admin/companies', () => {
  it('lists the verification queue', async () => {
    await makeCompany(employer, { name: 'Queue One', status: 'pending' });
    await makeCompany(otherEmployer, { name: 'Queue Two', status: 'pending' });
    await makeCompany(jobseeker, { name: 'Approved Co', status: 'active' });

    const res = await request(app).get('/api/v1/admin/companies').query({ status: 'pending' }).set('Cookie', admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.meta.total).toBe(2);

    const all = await request(app).get('/api/v1/admin/companies').set('Cookie', admin.cookie);
    expect(all.body.data.meta.total).toBe(3);
  });

  it('is admin-only', async () => {
    const res = await request(app).get('/api/v1/admin/companies').set('Cookie', employer.cookie);
    expect(res.status).toBe(403);
  });
});

describe('GET /api/v1/admin/jobs', () => {
  it('lists every listing with company and application counts', async () => {
    const companyA = await makeCompany(employer, { name: 'Job Co A', status: 'active' });
    const companyB = await makeCompany(otherEmployer, { name: 'Job Co B', status: 'active' });
    const published = await makeJob(companyA, employer, { title: 'Published Role', status: 'published', publishedAt: new Date() });
    await makeJob(companyB, otherEmployer, { title: 'Draft Role', status: 'draft' });
    await makeApplication(published, jobseeker);

    const res = await request(app).get('/api/v1/admin/jobs').set('Cookie', admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.meta.total).toBe(2);

    const publishedRow = res.body.data.items.find((row: { title: string }) => row.title === 'Published Role');
    expect(publishedRow).toMatchObject({ status: 'published', applications: 1 });
    expect(publishedRow.company).toMatchObject({ name: 'Job Co A' });

    const drafts = await request(app).get('/api/v1/admin/jobs').query({ status: 'draft' }).set('Cookie', admin.cookie);
    expect(drafts.body.data.items).toHaveLength(1);
    expect(drafts.body.data.items[0].title).toBe('Draft Role');
  });

  it('is admin-only', async () => {
    const res = await request(app).get('/api/v1/admin/jobs').set('Cookie', jobseeker.cookie);
    expect(res.status).toBe(403);
  });
});
