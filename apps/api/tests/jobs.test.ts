/**
 * Phase 4 — jobs module tests (CRUD, lifecycle, ownership, public search).
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { JobSkill, Skill } from '../src/database/models';
import {
  makeCompany,
  makeJob,
  makeSkills,
  makeUser,
  type TestUser,
} from './helpers/fixtures';
import { resetDatabase, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

let employer: TestUser;
let otherEmployer: TestUser;
let jobseeker: TestUser;
let admin: TestUser;
let pythonId: string;
let reactId: string;

const VALID_JOB = {
  title: 'Backend Developer',
  description: 'Build and maintain REST APIs, write tests, and ship features every week.',
  location: 'Kathmandu',
  employmentType: 'full_time',
  workplace: 'hybrid',
  experienceLevel: 'mid',
  salaryMin: 80000,
  salaryMax: 140000,
  currency: 'NPR',
  salaryPeriod: 'month',
  skillIds: [] as string[],
};

beforeAll(async () => {
  await setupTestDatabase();
  await Skill.destroy({ where: {}, force: true });
  const [python, react] = await makeSkills(['Python', 'React']);
  pythonId = python.id;
  reactId = react.id;
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  employer = await makeUser({ role: 'employer', name: 'Owner' });
  otherEmployer = await makeUser({ role: 'employer', name: 'Rival' });
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Applicant' });
  admin = await makeUser({ role: 'admin', name: 'Admin' });
});

async function createPublishedJob(overrides: Parameters<typeof makeJob>[2] = {}) {
  const company = await makeCompany(employer, { status: 'active' });
  const job = await makeJob(company, employer, {
    status: 'published',
    publishedAt: new Date(),
    ...overrides,
  });
  return { company, job };
}

describe('POST /api/v1/jobs', () => {
  it('creates a draft in the caller own company', async () => {
    await makeCompany(employer, { status: 'active' });

    const res = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send({ ...VALID_JOB, skillIds: [pythonId] });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ title: 'Backend Developer', status: 'draft' });
    expect(res.body.data.skills).toHaveLength(1);
    expect(res.body.data.skills[0].name).toBe('Python');
    expect(res.body.data.company).toBeDefined();
  });

  it('rejects employers without a company', async () => {
    const res = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send(VALID_JOB);

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Create your company');
  });

  it('rejects companies pending verification', async () => {
    await makeCompany(employer, { status: 'pending' });

    const res = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send(VALID_JOB);

    expect(res.status).toBe(403);
    expect(res.body.message).toContain('verification');
  });

  it('is forbidden for jobseekers', async () => {
    const res = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', jobseeker.cookie)
      .send(VALID_JOB);
    expect(res.status).toBe(403);
  });

  it('validates field lengths and salary ordering', async () => {
    await makeCompany(employer, { status: 'active' });

    const tooShort = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send({ ...VALID_JOB, title: 'AB' });
    expect(tooShort.status).toBe(400);
    expect(tooShort.body.errors?.[0]?.field).toBe('title');

    const badSalary = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send({ ...VALID_JOB, salaryMin: 200000, salaryMax: 100000 });
    expect(badSalary.status).toBe(400);
    expect(badSalary.body.errors?.[0]?.field).toBe('salaryMax');
  });
});

describe('GET /api/v1/jobs/:id', () => {
  it('shows drafts to the owner but hides them from everyone else', async () => {
    await makeCompany(employer, { status: 'active' });
    const create = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send(VALID_JOB);
    const jobId = create.body.data.id;

    const owner = await request(app).get(`/api/v1/jobs/${jobId}`).set('Cookie', employer.cookie);
    expect(owner.status).toBe(200);

    const anon = await request(app).get(`/api/v1/jobs/${jobId}`);
    expect(anon.status).toBe(404);

    const rival = await request(app)
      .get(`/api/v1/jobs/${jobId}`)
      .set('Cookie', otherEmployer.cookie);
    expect(rival.status).toBe(404);
  });

  it('returns full detail for published jobs of active companies', async () => {
    const { job, company } = await createPublishedJob({ title: 'Full Stack Engineer' });

    const res = await request(app).get(`/api/v1/jobs/${job.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ title: 'Full Stack Engineer', status: 'published' });
    expect(res.body.data.company).toMatchObject({ id: company.id, name: company.name });
    expect(res.body.data.skills).toEqual([]);
  });

  it('increments the view counter on public reads', async () => {
    const { job } = await createPublishedJob();

    await request(app).get(`/api/v1/jobs/${job.id}`);
    await request(app).get(`/api/v1/jobs/${job.id}`);
    await new Promise((resolve) => setTimeout(resolve, 150));

    const res = await request(app).get(`/api/v1/jobs/${job.id}`);
    expect(res.body.data.viewCount).toBeGreaterThanOrEqual(2);
  });

  it('404s for unknown ids', async () => {
    const res = await request(app).get('/api/v1/jobs/00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
  });

  it('404s instead of 500 on non-uuid params', async () => {
    const res = await request(app).get('/api/v1/jobs/not-a-uuid');
    expect(res.status).toBe(404);
  });

  it('404s instead of 500 on non-uuid params for mutations', async () => {
    const res = await request(app)
      .patch('/api/v1/jobs/not-a-uuid')
      .set('Cookie', employer.cookie)
      .send({ title: 'A valid title' });
    expect(res.status).toBe(404);
  });
});

describe('GET /api/v1/jobs (public search)', () => {
  it('returns published jobs of active companies only', async () => {
    await createPublishedJob({ title: 'Visible Job' });

    // Draft job at an active company — hidden by status
    const activeCompany = await makeCompany(otherEmployer, { status: 'active' });
    await makeJob(activeCompany, otherEmployer, { title: 'Draft Job', status: 'draft' });

    // Published job at a PENDING company — hidden until verification
    const pendingOwner = await makeUser({ role: 'employer', name: 'Pending Owner' });
    const pendingCompany = await makeCompany(pendingOwner, { status: 'pending' });
    await makeJob(pendingCompany, pendingOwner, {
      title: 'Hidden Pending Job',
      status: 'published',
      publishedAt: new Date(),
    });

    const res = await request(app).get('/api/v1/jobs');
    expect(res.status).toBe(200);
    const titles = res.body.data.items.map((job: { title: string }) => job.title);
    expect(titles).toContain('Visible Job');
    expect(titles).not.toContain('Draft Job');
    expect(titles).not.toContain('Hidden Pending Job');
    expect(res.body.data.meta.total).toBe(1);
  });

  it('filters by keyword, location, type and workplace', async () => {
    await createPublishedJob({
      title: 'React Developer',
      location: 'Pokhara',
      workplace: 'remote',
      employmentType: 'contract',
    });
    await createPublishedJob({
      title: 'Office Manager',
      location: 'Kathmandu',
      workplace: 'onsite',
      employmentType: 'full_time',
    });

    const byKeyword = await request(app).get('/api/v1/jobs').query({ q: 'react' });
    expect(byKeyword.body.data.items).toHaveLength(1);
    expect(byKeyword.body.data.items[0].title).toBe('React Developer');

    const byLocation = await request(app).get('/api/v1/jobs').query({ location: 'pokhara' });
    expect(byLocation.body.data.items).toHaveLength(1);

    const byWorkplace = await request(app).get('/api/v1/jobs').query({ workplace: 'remote' });
    expect(byWorkplace.body.data.items).toHaveLength(1);

    const byType = await request(app).get('/api/v1/jobs').query({ employmentType: 'full_time' });
    expect(byType.body.data.items).toHaveLength(1);
    expect(byType.body.data.items[0].title).toBe('Office Manager');
  });

  it('filters by skills (at least one match)', async () => {
    const { job: pythonJob } = await createPublishedJob({ title: 'Python Engineer' });
    await JobSkill.create({ jobId: pythonJob.id, skillId: pythonId });

    await createPublishedJob({ title: 'Designer' }); // no skills

    const res = await request(app).get('/api/v1/jobs').query({ skills: 'python' });
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].title).toBe('Python Engineer');
    expect(res.body.data.items[0].skills[0].name).toBe('Python');
  });

  it('filters by minimum salary', async () => {
    await createPublishedJob({ title: 'Big Salary', salaryMin: 300000, salaryMax: 400000 });
    await createPublishedJob({ title: 'Small Salary', salaryMin: 50000, salaryMax: 90000 });

    const res = await request(app).get('/api/v1/jobs').query({ minSalary: 200000 });
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].title).toBe('Big Salary');
  });

  it('sorts by salary and paginates', async () => {
    await createPublishedJob({ title: 'Low', salaryMin: 10000, salaryMax: 20000 });
    await createPublishedJob({ title: 'High', salaryMin: 500000, salaryMax: 700000 });

    const sorted = await request(app).get('/api/v1/jobs').query({ sort: 'salary' });
    expect(sorted.body.data.items[0].title).toBe('High');

    const page1 = await request(app).get('/api/v1/jobs').query({ pageSize: 1, page: 1 });
    expect(page1.body.data.items).toHaveLength(1);
    expect(page1.body.data.meta).toMatchObject({ total: 2, totalPages: 2, page: 1 });

    const page2 = await request(app).get('/api/v1/jobs').query({ pageSize: 1, page: 2 });
    expect(page2.body.data.items).toHaveLength(1);
    expect(page2.body.data.meta.page).toBe(2);
    // Different job on each page
    expect(page2.body.data.items[0].id).not.toBe(page1.body.data.items[0].id);
  });
});

describe('GET /api/v1/jobs/mine', () => {
  it('lists own jobs (all statuses) and nothing else', async () => {
    const myCompany = await makeCompany(employer, { status: 'active' });
    const theirCompany = await makeCompany(otherEmployer, { status: 'active' });
    await makeJob(myCompany, employer, { title: 'Mine Draft' });
    await makeJob(theirCompany, otherEmployer, {
      title: 'Not Mine',
      status: 'published',
      publishedAt: new Date(),
    });

    const res = await request(app).get('/api/v1/jobs/mine').set('Cookie', employer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].title).toBe('Mine Draft');
  });

  it('returns an empty page when the employer has no company', async () => {
    const res = await request(app).get('/api/v1/jobs/mine').set('Cookie', employer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(0);
    expect(res.body.data.meta.total).toBe(0);
  });

  it('requires the employer role', async () => {
    const res = await request(app).get('/api/v1/jobs/mine').set('Cookie', jobseeker.cookie);
    expect(res.status).toBe(403);
  });
});

describe('PATCH /api/v1/jobs/:id', () => {
  it('lets the owner update fields and skills', async () => {
    const { job } = await createPublishedJob();

    const res = await request(app)
      .patch(`/api/v1/jobs/${job.id}`)
      .set('Cookie', employer.cookie)
      .send({ title: 'Updated Title', skillIds: [pythonId, reactId] });

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Updated Title');
    expect(res.body.data.skills).toHaveLength(2);
  });

  it('blocks other employers (published jobs → 403)', async () => {
    const { job } = await createPublishedJob();

    const res = await request(app)
      .patch(`/api/v1/jobs/${job.id}`)
      .set('Cookie', otherEmployer.cookie)
      .send({ title: 'Hijacked' });

    expect(res.status).toBe(403);
  });

  it('admins may edit any job', async () => {
    const { job } = await createPublishedJob();

    const res = await request(app)
      .patch(`/api/v1/jobs/${job.id}`)
      .set('Cookie', admin.cookie)
      .send({ title: 'Admin Edit' });

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Admin Edit');
  });
});

describe('job lifecycle (publish/close/delete)', () => {
  it('publishes a draft and makes it publicly visible', async () => {
    await makeCompany(employer, { status: 'active' });
    const create = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send(VALID_JOB);
    const jobId = create.body.data.id;

    const res = await request(app).post(`/api/v1/jobs/${jobId}/publish`).set('Cookie', employer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('published');
    expect(res.body.data.publishedAt).toBeTruthy();

    const anon = await request(app).get(`/api/v1/jobs/${jobId}`);
    expect(anon.status).toBe(200);
  });

  it('rejects invalid transitions', async () => {
    await makeCompany(employer, { status: 'active' });
    const create = await request(app)
      .post('/api/v1/jobs')
      .set('Cookie', employer.cookie)
      .send(VALID_JOB);
    const jobId = create.body.data.id;

    // draft → closed is not allowed
    const closeDraft = await request(app)
      .post(`/api/v1/jobs/${jobId}/close`)
      .set('Cookie', employer.cookie);
    expect(closeDraft.status).toBe(400);

    // published → published is not allowed either
    await request(app).post(`/api/v1/jobs/${jobId}/publish`).set('Cookie', employer.cookie);
    const republish = await request(app)
      .post(`/api/v1/jobs/${jobId}/publish`)
      .set('Cookie', employer.cookie);
    expect(republish.status).toBe(400);
  });

  it('closes a published job (hides it from search)', async () => {
    const { job } = await createPublishedJob({ title: 'Closing Down' });

    const res = await request(app)
      .post(`/api/v1/jobs/${job.id}/close`)
      .set('Cookie', employer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('closed');

    const search = await request(app).get('/api/v1/jobs').query({ q: 'closing' });
    expect(search.body.data.items).toHaveLength(0);

    // Reopen
    const reopen = await request(app)
      .post(`/api/v1/jobs/${job.id}/publish`)
      .set('Cookie', employer.cookie);
    expect(reopen.status).toBe(200);
    expect(reopen.body.data.status).toBe('published');
  });

  it('deletes a job (soft) so it disappears everywhere', async () => {
    const { job } = await createPublishedJob({ title: 'Doomed Job' });

    const del = await request(app).delete(`/api/v1/jobs/${job.id}`).set('Cookie', employer.cookie);
    expect(del.status).toBe(200);

    const detail = await request(app).get(`/api/v1/jobs/${job.id}`);
    expect(detail.status).toBe(404);

    const search = await request(app).get('/api/v1/jobs').query({ q: 'doomed' });
    expect(search.body.data.items).toHaveLength(0);
  });
});
