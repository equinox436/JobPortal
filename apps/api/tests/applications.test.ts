/**
 * Phase 5 — applications module tests (apply flow, pipeline, scoping, history).
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Skill } from '../src/database/models';
import {
  makeApplication,
  makeCompany,
  makeJob,
  makeResume,
  makeSkills,
  makeUser,
  type TestUser,
} from './helpers/fixtures';
import { resetDatabase, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

let employer: TestUser;
let otherEmployer: TestUser;
let jobseeker: TestUser;
let rivalSeeker: TestUser;
let admin: TestUser;

beforeAll(async () => {
  await setupTestDatabase();
  await Skill.destroy({ where: {}, force: true });
  await makeSkills(['Go', 'Kubernetes']);
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  employer = await makeUser({ role: 'employer', name: 'Owner' });
  otherEmployer = await makeUser({ role: 'employer', name: 'Rival' });
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Applicant' });
  rivalSeeker = await makeUser({ role: 'jobseeker', name: 'Rival Applicant' });
  admin = await makeUser({ role: 'admin', name: 'Admin' });
});

async function publishedJob(overrides: Parameters<typeof makeJob>[2] = {}) {
  const company = await makeCompany(employer, { status: 'active' });
  const job = await makeJob(company, employer, {
    status: 'published',
    publishedAt: new Date(),
    ...overrides,
  });
  return { company, job };
}

describe('POST /api/v1/applications', () => {
  it('submits an application and writes the initial audit entry', async () => {
    const { job } = await publishedJob();

    const res = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', jobseeker.cookie)
      .send({ jobId: job.id, coverLetter: 'Pick me — I ship fast.' });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      jobId: job.id,
      candidateId: jobseeker.id,
      status: 'applied',
      coverLetter: 'Pick me — I ship fast.',
      resumeId: null,
    });
    expect(res.body.data.job.title).toContain('Senior Engineer');

    const history = await request(app)
      .get(`/api/v1/applications/${res.body.data.id}/history`)
      .set('Cookie', jobseeker.cookie);
    expect(history.status).toBe(200);
    expect(history.body.data).toHaveLength(1);
    expect(history.body.data[0]).toMatchObject({ fromStatus: null, toStatus: 'applied', changedByName: 'Applicant' });
  });

  it('attaches the candidate own resume', async () => {
    const { job } = await publishedJob();
    const resume = await makeResume(jobseeker, { originalName: 'my-cv.pdf' });

    const res = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', jobseeker.cookie)
      .send({ jobId: job.id, resumeId: resume.id });

    expect(res.status).toBe(201);
    expect(res.body.data.resume).toMatchObject({ id: resume.id, originalName: 'my-cv.pdf' });
  });

  it('rejects a resume belonging to someone else', async () => {
    const { job } = await publishedJob();
    const foreignResume = await makeResume(rivalSeeker);

    const res = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', jobseeker.cookie)
      .send({ jobId: job.id, resumeId: foreignResume.id });

    expect(res.status).toBe(404);
  });

  it('rejects duplicate applications with 409', async () => {
    const { job } = await publishedJob();
    await makeApplication(job, jobseeker);

    const res = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', jobseeker.cookie)
      .send({ jobId: job.id });

    expect(res.status).toBe(409);
  });

  it('404s for draft or unknown jobs', async () => {
    const { job } = await publishedJob({ status: 'draft', publishedAt: null });

    const draft = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', jobseeker.cookie)
      .send({ jobId: job.id });
    expect(draft.status).toBe(404);

    const unknown = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', jobseeker.cookie)
      .send({ jobId: '00000000-0000-4000-8000-000000000000' });
    expect(unknown.status).toBe(404);
  });

  it('is forbidden for employers and anonymous callers', async () => {
    const { job } = await publishedJob();

    const asEmployer = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', employer.cookie)
      .send({ jobId: job.id });
    expect(asEmployer.status).toBe(403);

    const anonymous = await request(app).post('/api/v1/applications').send({ jobId: job.id });
    expect(anonymous.status).toBe(401);
  });
});

describe('GET /api/v1/applications', () => {
  it('returns the candidate own applications only', async () => {
    const { job } = await publishedJob();
    await makeApplication(job, jobseeker);
    await makeApplication(job, rivalSeeker);

    const mine = await request(app).get('/api/v1/applications/mine').set('Cookie', jobseeker.cookie);
    expect(mine.status).toBe(200);
    expect(mine.body.data.items).toHaveLength(1);
    expect(mine.body.data.items[0].candidateId).toBe(jobseeker.id);
    expect(mine.body.data.meta.total).toBe(1);
  });

  it('filters the candidate listing by jobId (used by the Apply button)', async () => {
    const { job } = await publishedJob();
    const otherCompany = await makeCompany(employer, { status: 'active' });
    const otherJob = await makeJob(otherCompany, employer, { status: 'published', publishedAt: new Date() });
    await makeApplication(job, jobseeker);
    await makeApplication(otherJob, jobseeker);

    const forJob = await request(app)
      .get(`/api/v1/applications/mine?jobId=${job.id}`)
      .set('Cookie', jobseeker.cookie);
    expect(forJob.status).toBe(200);
    expect(forJob.body.data.items).toHaveLength(1);
    expect(forJob.body.data.items[0].jobId).toBe(job.id);
  });

  it('lets employers list applicants of their own jobs and scopes rivals out', async () => {
    const { job } = await publishedJob();
    await makeApplication(job, jobseeker);

    const rivalCompany = await makeCompany(otherEmployer, { status: 'active' });
    const rivalJob = await makeJob(rivalCompany, otherEmployer, { status: 'published', publishedAt: new Date() });
    await makeApplication(rivalJob, rivalSeeker);

    const own = await request(app).get('/api/v1/applications').set('Cookie', employer.cookie);
    expect(own.status).toBe(200);
    expect(own.body.data.items).toHaveLength(1);
    expect(own.body.data.items[0].candidate.name).toBe('Applicant');

    // Filtering by someone else's job hides its existence entirely.
    const scoped = await request(app)
      .get(`/api/v1/applications?jobId=${rivalJob.id}`)
      .set('Cookie', employer.cookie);
    expect(scoped.status).toBe(404);
  });

  it('lets admins list every application', async () => {
    const { job } = await publishedJob();
    await makeApplication(job, jobseeker);
    await makeApplication(job, rivalSeeker);

    const res = await request(app).get('/api/v1/applications').set('Cookie', admin.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
  });

  it('filters by status', async () => {
    const { job } = await publishedJob();
    await makeApplication(job, jobseeker, { status: 'applied' });
    await makeApplication(job, rivalSeeker, { status: 'shortlisted' });

    const res = await request(app)
      .get('/api/v1/applications?status=shortlisted')
      .set('Cookie', employer.cookie);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].candidate.name).toBe('Rival Applicant');
  });

  it('is forbidden for jobseekers hitting the employer listing', async () => {
    const res = await request(app).get('/api/v1/applications').set('Cookie', jobseeker.cookie);
    expect(res.status).toBe(403);
  });
});

describe('GET /api/v1/applications/:id', () => {
  it('shows the candidate their own application with candidate + resume data', async () => {
    const { job } = await publishedJob();
    const resume = await makeResume(jobseeker);
    const application = await makeApplication(job, jobseeker, { resumeId: resume.id });

    const res = await request(app)
      .get(`/api/v1/applications/${application.id}`)
      .set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: application.id, status: 'applied' });
    expect(res.body.data.candidate).toMatchObject({ name: 'Applicant', email: jobseeker.email });
    expect(res.body.data.resume.id).toBe(resume.id);
  });

  it('hides applications from rival employers and strangers (404)', async () => {
    const { job } = await publishedJob();
    const application = await makeApplication(job, jobseeker);

    const rival = await request(app)
      .get(`/api/v1/applications/${application.id}`)
      .set('Cookie', otherEmployer.cookie);
    expect(rival.status).toBe(404);

    const stranger = await request(app)
      .get(`/api/v1/applications/${application.id}`)
      .set('Cookie', rivalSeeker.cookie);
    expect(stranger.status).toBe(404);
  });
});

describe('PATCH /api/v1/applications/:id/status', () => {
  it('applies a valid transition and records the audit trail', async () => {
    const { job } = await publishedJob();
    const application = await makeApplication(job, jobseeker);

    const res = await request(app)
      .patch(`/api/v1/applications/${application.id}/status`)
      .set('Cookie', employer.cookie)
      .send({ status: 'under_review' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('under_review');

    const history = await request(app)
      .get(`/api/v1/applications/${application.id}/history`)
      .set('Cookie', employer.cookie);
    expect(history.body.data).toHaveLength(2);
    expect(history.body.data[1]).toMatchObject({
      fromStatus: 'applied',
      toStatus: 'under_review',
      changedByName: 'Owner',
    });
  });

  it('rejects transitions outside the pipeline matrix', async () => {
    const { job } = await publishedJob();
    const application = await makeApplication(job, jobseeker); // applied

    const res = await request(app)
      .patch(`/api/v1/applications/${application.id}/status`)
      .set('Cookie', employer.cookie)
      .send({ status: 'hired' });
    expect(res.status).toBe(400);

    const same = await request(app)
      .patch(`/api/v1/applications/${application.id}/status`)
      .set('Cookie', employer.cookie)
      .send({ status: 'applied' });
    expect(same.status).toBe(400);
  });

  it('forbids candidates and rival employers', async () => {
    const { job } = await publishedJob();
    const application = await makeApplication(job, jobseeker);

    const byCandidate = await request(app)
      .patch(`/api/v1/applications/${application.id}/status`)
      .set('Cookie', jobseeker.cookie)
      .send({ status: 'under_review' });
    expect(byCandidate.status).toBe(403);

    const byRival = await request(app)
      .patch(`/api/v1/applications/${application.id}/status`)
      .set('Cookie', otherEmployer.cookie)
      .send({ status: 'under_review' });
    expect(byRival.status).toBe(404);
  });

  it('lets admins move any application', async () => {
    const { job } = await publishedJob();
    const application = await makeApplication(job, jobseeker);

    const res = await request(app)
      .patch(`/api/v1/applications/${application.id}/status`)
      .set('Cookie', admin.cookie)
      .send({ status: 'rejected' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('rejected');
  });
});
