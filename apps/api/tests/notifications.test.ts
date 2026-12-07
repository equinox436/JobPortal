/**
 * Phase 7 — notifications tests: scoping/read state for the bell, the
 * event hooks (applications, interviews, verification, billing are
 * covered here or in billing.test), and smart job alert delivery.
 *
 * The AI service is mocked at the ai-client boundary for the smart
 * alert case; everything else is plain relational data.
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import {
  JobseekerProfile,
  JobseekerProfileSkill,
  Notification,
  Skill,
} from '../src/database/models';
import { aiClient } from '../src/services/ai-client';
import {
  markRead,
  notifyUser,
} from '../src/modules/notifications/service';
import {
  makeApplication,
  makeCompany,
  makeJob,
  makeUser,
  type TestUser,
} from './helpers/fixtures';
import { resetDatabase, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

vi.mock('../src/services/ai-client', () => ({
  aiClient: {
    matchJob: vi.fn(),
    matchCandidates: vi.fn(),
    recommendJobs: vi.fn(),
    rankCandidates: vi.fn(),
  },
}));

const app = createApp();

let employer: TestUser;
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
  vi.clearAllMocks();
  vi.mocked(aiClient.matchCandidates).mockResolvedValue([]);

  employer = await makeUser({ role: 'employer', name: 'Owner' });
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Seeker' });
  admin = await makeUser({ role: 'admin', name: 'Admin' });
});

async function publishedJobFixture(status: 'draft' | 'published' = 'published') {
  const company = await makeCompany(employer, { status: 'active' });
  const job = await makeJob(company, employer, {
    status,
    publishedAt: status === 'published' ? new Date() : null,
  });
  return { company, job };
}

/** Polls until the (possibly background) condition holds. */
async function until(check: () => Promise<boolean>, label: string): Promise<void> {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`timed out waiting for ${label}`);
}

/** Skills are reference data (never truncated) — find, don't create. */
async function ensureSkills(names: string[]): Promise<{ id: string }[]> {
  const rows: { id: string }[] = [];
  for (const name of names) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const [skill] = await Skill.findOrCreate({ where: { slug }, defaults: { name, slug } });
    rows.push(skill);
  }
  return rows;
}

/** Gives the jobseeker a profile with the named skills (alert target). */
async function withProfile(user: TestUser, skills: string[]): Promise<void> {
  const [profile] = await JobseekerProfile.findOrCreate({ where: { userId: user.id } });
  const skillRows = await ensureSkills(skills);
  await JobseekerProfileSkill.bulkCreate(
    skillRows.map((skill) => ({ profileId: profile.id, skillId: skill.id })),
  );
}

describe('GET /api/v1/notifications', () => {
  it('lists only the caller’s notifications, newest first, with unread count', async () => {
    await notifyUser({ userId: employer.id, type: 'company_verified', title: 'Approved' });
    await notifyUser({ userId: employer.id, type: 'application_submitted', title: 'New applicant' });
    await notifyUser({ userId: jobseeker.id, type: 'job_match', title: 'Match for you' });

    const res = await request(app).get('/api/v1/notifications').set('Cookie', employer.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.items[0].title).toBe('New applicant'); // newest first
    expect(res.body.data.items[0].readAt).toBeNull();
    expect(res.body.data.unread).toBe(2);
    expect(res.body.data.meta).toMatchObject({ total: 2, page: 1, pageSize: 20 });
  });

  it('filters unread rows', async () => {
    const first = await notifyUser({ userId: employer.id, type: 'company_verified', title: 'Read one' });
    await notifyUser({ userId: employer.id, type: 'application_submitted', title: 'Unread one' });
    await markRead(employer.id, first.id);

    const res = await request(app)
      .get('/api/v1/notifications')
      .query({ unread: 'true' })
      .set('Cookie', employer.cookie);

    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].title).toBe('Unread one');
    expect(res.body.data.unread).toBe(1);
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/notifications');
    expect(res.status).toBe(401);
  });
});

describe('PATCH /api/v1/notifications/:id/read', () => {
  it('marks one of the caller’s notifications read (idempotent)', async () => {
    const row = await notifyUser({ userId: employer.id, type: 'company_verified', title: 'Hello' });

    const first = await request(app)
      .patch(`/api/v1/notifications/${row.id}/read`)
      .set('Cookie', employer.cookie);
    expect(first.status).toBe(200);
    expect(first.body.data.readAt).not.toBeNull();

    const again = await request(app)
      .patch(`/api/v1/notifications/${row.id}/read`)
      .set('Cookie', employer.cookie);
    expect(again.status).toBe(200);
    expect(again.body.data.readAt).toBe(first.body.data.readAt);
  });

  it('404s other people’s notifications and malformed ids', async () => {
    const row = await notifyUser({ userId: jobseeker.id, type: 'job_match', title: 'Private' });

    const foreign = await request(app)
      .patch(`/api/v1/notifications/${row.id}/read`)
      .set('Cookie', employer.cookie);
    expect(foreign.status).toBe(404);

    const malformed = await request(app)
      .patch('/api/v1/notifications/not-a-uuid/read')
      .set('Cookie', employer.cookie);
    expect(malformed.status).toBe(404);
  });
});

describe('PATCH /api/v1/notifications/read-all', () => {
  it('marks every unread notification read and reports the count', async () => {
    const first = await notifyUser({ userId: employer.id, type: 'company_verified', title: 'One' });
    await notifyUser({ userId: employer.id, type: 'application_submitted', title: 'Two' });
    await markRead(employer.id, first.id);

    const res = await request(app).patch('/api/v1/notifications/read-all').set('Cookie', employer.cookie);
    expect(res.status).toBe(200);
    expect(res.body.data.updated).toBe(1);

    const again = await request(app).patch('/api/v1/notifications/read-all').set('Cookie', employer.cookie);
    expect(again.body.data.updated).toBe(0);
  });
});

describe('event hooks', () => {
  it('notifies the employer when a candidate applies', async () => {
    const { job } = await publishedJobFixture();

    const applied = await request(app)
      .post('/api/v1/applications')
      .set('Cookie', jobseeker.cookie)
      .send({ jobId: job.id });
    expect(applied.status).toBe(201);

    const res = await request(app).get('/api/v1/notifications').set('Cookie', employer.cookie);
    const item = res.body.data.items[0];
    expect(item.type).toBe('application_submitted');
    expect(item.title).toContain(job.title);
    expect(item.link).toBe('/employer/candidates');
    expect(item.readAt).toBeNull();
  });

  it('notifies the candidate when the application moves stage', async () => {
    const { job } = await publishedJobFixture();
    const application = await makeApplication(job, jobseeker);

    const moved = await request(app)
      .patch(`/api/v1/applications/${application.id}/status`)
      .set('Cookie', employer.cookie)
      .send({ status: 'under_review' });
    expect(moved.status).toBe(200);

    const res = await request(app).get('/api/v1/notifications').set('Cookie', jobseeker.cookie);
    const item = res.body.data.items[0];
    expect(item.type).toBe('application_status');
    expect(item.title).toContain('under review');
    expect(item.link).toBe('/jobseeker/applications');
  });

  it('notifies the candidate when an interview is scheduled', async () => {
    const { job } = await publishedJobFixture();
    const application = await makeApplication(job, jobseeker, { status: 'shortlisted' });

    const scheduled = await request(app)
      .post('/api/v1/interviews')
      .set('Cookie', employer.cookie)
      .send({
        applicationId: application.id,
        type: 'video',
        scheduledAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });
    expect(scheduled.status).toBe(201);

    const res = await request(app).get('/api/v1/notifications').set('Cookie', jobseeker.cookie);
    const item = res.body.data.items[0];
    expect(item.type).toBe('interview_scheduled');
    expect(item.link).toBe('/jobseeker/applications');
  });

  it('notifies the employer when the admin verifies the company', async () => {
    const company = await makeCompany(employer, { name: 'Verify Co', status: 'pending' });

    const verified = await request(app)
      .post(`/api/v1/companies/${company.id}/verify`)
      .set('Cookie', admin.cookie);
    expect(verified.status).toBe(200);

    const res = await request(app).get('/api/v1/notifications').set('Cookie', employer.cookie);
    const item = res.body.data.items[0];
    expect(item.type).toBe('company_verified');
    expect(item.title).toContain('Verify Co');
    expect(item.link).toBe('/employer/dashboard');
  });
});

describe('smart job alerts', () => {
  it('notifies strong-fit jobseekers when a job is published', async () => {
    const { job } = await publishedJobFixture('draft');
    await withProfile(jobseeker, ['Go', 'Kubernetes']);
    vi.mocked(aiClient.matchCandidates).mockResolvedValue([
      {
        candidateId: jobseeker.id,
        score: 91,
        skillMatch: { score: 100, matchedSkills: ['Go'], missingSkills: [] },
        breakdown: { skills: 100, experience: 60, education: 80 },
        explanation: 'matched all required skills',
      },
    ]);

    const published = await request(app)
      .post(`/api/v1/jobs/${job.id}/publish`)
      .set('Cookie', employer.cookie);
    expect(published.status).toBe(200);

    // The alert runs in the background — poll until it lands.
    await until(
      async () =>
        (await Notification.count({ where: { userId: jobseeker.id, type: 'job_match' } })) === 1,
      'job_match notification',
    );

    const row = await Notification.findOne({ where: { userId: jobseeker.id, type: 'job_match' } });
    expect(row?.title).toContain(job.title);
    expect(row?.link).toBe(`/jobs/${job.id}`);
    expect(row?.body).toContain('91%');
  });

  it('stays silent when the AI service returns no matches', async () => {
    const { job } = await publishedJobFixture('draft');
    await withProfile(jobseeker, ['Go']);
    vi.mocked(aiClient.matchCandidates).mockResolvedValue([]);

    await request(app).post(`/api/v1/jobs/${job.id}/publish`).set('Cookie', employer.cookie);
    await new Promise((resolve) => setTimeout(resolve, 150));

    expect(await Notification.count({ where: { type: 'job_match' } })).toBe(0);
  });
});
