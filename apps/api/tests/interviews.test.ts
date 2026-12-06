/**
 * Phase 5 — interviews module tests (scheduling, pipeline moves, feedback).
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Skill } from '../src/database/models';
import {
  makeApplication,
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

const FUTURE = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

beforeAll(async () => {
  await setupTestDatabase();
  await Skill.destroy({ where: {}, force: true });
  await makeSkills(['Figma', 'SQL']);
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

async function shortlistedApplication() {
  const company = await makeCompany(employer, { status: 'active' });
  const job = await makeJob(company, employer, { status: 'published', publishedAt: new Date() });
  const application = await makeApplication(job, jobseeker, { status: 'shortlisted' });
  return { company, job, application };
}

function scheduleBody(applicationId: string, overrides: Record<string, unknown> = {}) {
  return {
    applicationId,
    type: 'video',
    scheduledAt: FUTURE,
    durationMinutes: 60,
    location: 'https://meet.example.com/recruit-interview',
    notes: 'Bring your portfolio.',
    ...overrides,
  };
}

describe('POST /api/v1/interviews', () => {
  it('schedules from shortlisted and advances the application', async () => {
    const { application } = await shortlistedApplication();

    const res = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ type: 'video', status: 'scheduled', durationMinutes: 60 });
    expect(res.body.data.job.title).toContain('Senior Engineer');
    expect(res.body.data.candidate.name).toBe('Applicant');

    // Pipeline moved with an audit entry.
    const detail = await request(app)
      .get(`/api/v1/applications/${application.id}`)
      .set('Cookie', employer.cookie);
    expect(detail.body.data.status).toBe('interview_scheduled');

    const history = await request(app)
      .get(`/api/v1/applications/${application.id}/history`)
      .set('Cookie', employer.cookie);
    expect(history.body.data.at(-1)).toMatchObject({
      fromStatus: 'shortlisted',
      toStatus: 'interview_scheduled',
    });
  });

  it('rejects scheduling before shortlisting', async () => {
    const company = await makeCompany(employer, { status: 'active' });
    const job = await makeJob(company, employer, { status: 'published', publishedAt: new Date() });
    const application = await makeApplication(job, jobseeker, { status: 'applied' });

    const res = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('shortlisted');
  });

  it('allows follow-up rounds while already interview_scheduled', async () => {
    const { application } = await shortlistedApplication();
    await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const second = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id, { type: 'onsite', durationMinutes: 120 }));

    expect(second.status).toBe(201);
    expect(second.body.data.type).toBe('onsite');
  });

  it('scopes out rival employers and forbids candidates', async () => {
    const { application } = await shortlistedApplication();

    const byRival = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', otherEmployer.cookie)
      .send(scheduleBody(application.id));
    expect(byRival.status).toBe(404);

    const byCandidate = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', jobseeker.cookie)
      .send(scheduleBody(application.id));
    expect(byCandidate.status).toBe(403);
  });
});

describe('GET /api/v1/interviews', () => {
  it('shows candidates their own interviews and employers their company', async () => {
    const { application } = await shortlistedApplication();
    await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const asCandidate = await request(app).get('/api/v1/interviews').set('Cookie', jobseeker.cookie);
    expect(asCandidate.status).toBe(200);
    expect(asCandidate.body.data.items).toHaveLength(1);
    expect(asCandidate.body.data.items[0].candidate.name).toBe('Applicant');

    const asEmployer = await request(app).get('/api/v1/interviews').set('Cookie', employer.cookie);
    expect(asEmployer.body.data.items).toHaveLength(1);
    expect(asEmployer.body.data.items[0].job.title).toContain('Senior Engineer');

    const asRival = await request(app).get('/api/v1/interviews').set('Cookie', otherEmployer.cookie);
    expect(asRival.body.data.items).toHaveLength(0);
  });

  it('filters upcoming interviews', async () => {
    const { application } = await shortlistedApplication();
    await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const upcoming = await request(app)
      .get('/api/v1/interviews?upcoming=true')
      .set('Cookie', employer.cookie);
    expect(upcoming.body.data.items).toHaveLength(1);

    const past = await request(app).get('/api/v1/interviews?upcoming=false').set('Cookie', employer.cookie);
    expect(past.body.data.items).toHaveLength(0);
  });
});

describe('PATCH /api/v1/interviews/:id', () => {
  it('reschedules a scheduled interview', async () => {
    const { application } = await shortlistedApplication();
    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const newTime = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const res = await request(app)
      .patch(`/api/v1/interviews/${created.body.data.id}`)
      .set('Cookie', employer.cookie)
      .send({ scheduledAt: newTime, location: 'https://meet.example.com/other-room' });

    expect(res.status).toBe(200);
    expect(new Date(res.body.data.scheduledAt).toISOString()).toBe(newTime);
    expect(res.body.data.location).toBe('https://meet.example.com/other-room');
    expect(res.body.data.status).toBe('scheduled');
  });

  it('cancels a scheduled interview without rewinding the pipeline', async () => {
    const { application } = await shortlistedApplication();
    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const res = await request(app)
      .patch(`/api/v1/interviews/${created.body.data.id}`)
      .set('Cookie', employer.cookie)
      .send({ status: 'cancelled' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('cancelled');

    // Forward-only matrix: application stays interview_scheduled so the
    // employer can re-schedule a new round or reject.
    const detail = await request(app)
      .get(`/api/v1/applications/${application.id}`)
      .set('Cookie', employer.cookie);
    expect(detail.body.data.status).toBe('interview_scheduled');
  });

  it('rejects changes to completed interviews', async () => {
    const { application } = await shortlistedApplication();
    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));
    await request(app)
      .post(`/api/v1/interviews/${created.body.data.id}/feedback`)
      .set('Cookie', employer.cookie)
      .send({ result: 'passed' });

    const res = await request(app)
      .patch(`/api/v1/interviews/${created.body.data.id}`)
      .set('Cookie', employer.cookie)
      .send({ scheduledAt: FUTURE });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/v1/interviews/:id/feedback', () => {
  it('records the outcome and completes the application stage', async () => {
    const { application } = await shortlistedApplication();
    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const res = await request(app)
      .post(`/api/v1/interviews/${created.body.data.id}/feedback`)
      .set('Cookie', employer.cookie)
      .send({ result: 'passed', feedback: 'Strong system-design discussion.' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'completed', result: 'passed' });

    const detail = await request(app)
      .get(`/api/v1/applications/${application.id}`)
      .set('Cookie', employer.cookie);
    expect(detail.body.data.status).toBe('interview_completed');
  });

  it('rejects duplicate feedback and candidate submissions', async () => {
    const { application } = await shortlistedApplication();
    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const byCandidate = await request(app)
      .post(`/api/v1/interviews/${created.body.data.id}/feedback`)
      .set('Cookie', jobseeker.cookie)
      .send({ result: 'passed' });
    expect(byCandidate.status).toBe(403);

    await request(app)
      .post(`/api/v1/interviews/${created.body.data.id}/feedback`)
      .set('Cookie', employer.cookie)
      .send({ result: 'failed' });

    const again = await request(app)
      .post(`/api/v1/interviews/${created.body.data.id}/feedback`)
      .set('Cookie', employer.cookie)
      .send({ result: 'passed' });
    expect(again.status).toBe(400);
  });

  it('lets admins record feedback for any interview', async () => {
    const { application } = await shortlistedApplication();
    const created = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send(scheduleBody(application.id));

    const res = await request(app)
      .post(`/api/v1/interviews/${created.body.data.id}/feedback`)
      .set('Cookie', admin.cookie)
      .send({ result: 'no_show' });
    expect(res.status).toBe(200);
    expect(res.body.data.result).toBe('no_show');
  });
});
