/**
 * Phase 6 — recommendations + job match tests (AI integration).
 *
 * The FastAPI service is mocked at the ai-client boundary: these tests
 * cover Express's data assembly (profiles, jobs, applications), scoping
 * rules, the wire mapping, and the 503 degradation contract.
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import {
  JobseekerProfile,
  JobseekerProfileSkill,
  JobSkill,
  Skill,
} from '../src/database/models';
import { aiClient } from '../src/services/ai-client';
import { AppError } from '../src/utils/AppError';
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
let otherEmployer: TestUser;
let jobseeker: TestUser;
let rivalSeeker: TestUser;
let admin: TestUser;

const MATCH_RESULT = {
  score: 72.5,
  skillMatch: { score: 66.7, matchedSkills: ['TypeScript'], missingSkills: ['Go'] },
  breakdown: { skills: 66.7, experience: 100, education: 100 },
  explanation: 'matched 1/2 required skills; experience 100% of the requirement; education 100%.',
};

beforeAll(async () => {
  await setupTestDatabase();
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  vi.clearAllMocks();

  // Default AI answers; individual tests override what they assert on.
  vi.mocked(aiClient.matchJob).mockResolvedValue(MATCH_RESULT);
  vi.mocked(aiClient.recommendJobs).mockResolvedValue([]);
  vi.mocked(aiClient.rankCandidates).mockResolvedValue([]);

  employer = await makeUser({ role: 'employer', name: 'Owner' });
  otherEmployer = await makeUser({ role: 'employer', name: 'Rival Employer' });
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Seeker' });
  rivalSeeker = await makeUser({ role: 'jobseeker', name: 'Rival Seeker' });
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

/** Skills are reference data (never truncated) — find, don't create. */
async function ensureSkills(names: string[]): Promise<Skill[]> {
  const skills: Skill[] = [];
  for (const name of names) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const [skill] = await Skill.findOrCreate({ where: { slug }, defaults: { name, slug } });
    skills.push(skill);
  }
  return skills;
}

/** Gives a user a jobseeker profile with the named skills attached. */
async function withProfile(
  user: TestUser,
  skills: string[],
  overrides: { experienceYears?: number; location?: string } = {},
): Promise<void> {
  const [profile] = await JobseekerProfile.findOrCreate({ where: { userId: user.id } });
  profile.experienceYears = overrides.experienceYears ?? 4;
  profile.educationLevel = 'bachelors';
  profile.location = overrides.location ?? 'Kathmandu';
  await profile.save();

  const skillRows = await ensureSkills(skills);
  await JobseekerProfileSkill.bulkCreate(
    skillRows.map((skill) => ({ profileId: profile.id, skillId: skill.id })),
  );
}

/** Attaches existing skills to a job (JobSkill junction rows). */
async function attachSkills(jobId: string, names: string[]): Promise<void> {
  const skillRows = await ensureSkills(names);
  await JobSkill.bulkCreate(skillRows.map((skill) => ({ jobId, skillId: skill.id })));
}

describe('GET /api/v1/recommendations/jobs', () => {
  it('scores published jobs for the jobseeker, skipping ones already applied to', async () => {
    const { job: target } = await publishedJob({ title: 'TypeScript Engineer' });
    const { job: other } = await publishedJob({ title: 'Go Engineer' });
    const { job: appliedJob } = await publishedJob({ title: 'Already Applied' });
    await attachSkills(target.id, ['TypeScript']);
    await attachSkills(other.id, ['Go']);
    await attachSkills(appliedJob.id, ['TypeScript']);
    await withProfile(jobseeker, ['TypeScript', 'React']);
    await makeApplication(appliedJob, jobseeker);

    vi.mocked(aiClient.recommendJobs).mockResolvedValue([
      {
        jobId: target.id,
        score: 88.4,
        skillMatch: { score: 50, matchedSkills: ['TypeScript'], missingSkills: ['Go'] },
        explanation: 'matched 1/2 required skills; experience 100% of the requirement; education 100%.',
      },
    ]);

    const res = await request(app)
      .get('/api/v1/recommendations/jobs')
      .set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.profileComplete).toBe(true);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0]).toMatchObject({
      score: 88.4,
      job: { id: target.id, title: 'TypeScript Engineer' },
      skillMatch: { matchedSkills: ['TypeScript'], missingSkills: ['Go'] },
    });

    // The AI received the candidate profile + a pool without applied/draft jobs.
    expect(vi.mocked(aiClient.recommendJobs)).toHaveBeenCalledTimes(1);
    const [candidate, pool, topN] = vi.mocked(aiClient.recommendJobs).mock.calls[0];
    expect(candidate).toMatchObject({
      id: jobseeker.id,
      skills: ['React', 'TypeScript'],
      experience_years: 4,
      preferred_locations: ['Kathmandu'],
    });
    expect(pool.map((item) => item.id).sort()).toEqual([target.id, other.id].sort());
    expect(pool.every((item) => item.min_experience_years === 3)).toBe(true); // mid level
    expect(topN).toBe(10);
  });

  it('flags a profile without skills so the UI can hint', async () => {
    await publishedJob();

    const res = await request(app)
      .get('/api/v1/recommendations/jobs')
      .set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data.profileComplete).toBe(false);
    expect(res.body.data.items).toEqual([]);
  });

  it('rejects employers and anonymous callers', async () => {
    const asEmployer = await request(app)
      .get('/api/v1/recommendations/jobs')
      .set('Cookie', employer.cookie);
    expect(asEmployer.status).toBe(403);

    const anonymous = await request(app).get('/api/v1/recommendations/jobs');
    expect(anonymous.status).toBe(401);
  });

  it('answers 503 when the AI service is unavailable', async () => {
    await publishedJob();
    vi.mocked(aiClient.recommendJobs).mockRejectedValue(
      new AppError('AI matching is temporarily unavailable — please try again shortly', 503),
    );

    const res = await request(app)
      .get('/api/v1/recommendations/jobs')
      .set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(503);
    expect(res.body.message).toContain('temporarily unavailable');
  });
});

describe('GET /api/v1/recommendations/candidates', () => {
  it('ranks the applicants of an owned job with their profile data', async () => {
    const { job } = await publishedJob({ title: 'Platform Engineer' });
    await attachSkills(job.id, ['TypeScript', 'AWS']);
    await makeApplication(job, jobseeker);
    await makeApplication(job, rivalSeeker);
    await withProfile(jobseeker, ['TypeScript'], { experienceYears: 5 });
    await withProfile(rivalSeeker, ['Go'], { experienceYears: 2 });

    vi.mocked(aiClient.rankCandidates).mockResolvedValue([
      {
        candidateId: jobseeker.id,
        rank: 1,
        score: 91.2,
        skillMatch: { score: 50, matchedSkills: ['TypeScript'], missingSkills: ['AWS'] },
        breakdown: { skills: 50, experience: 100, education: 100 },
        explanation: 'matched 1/2 required skills.',
      },
      {
        candidateId: rivalSeeker.id,
        rank: 2,
        score: 40.0,
        skillMatch: { score: 0, matchedSkills: [], missingSkills: ['TypeScript', 'AWS'] },
        breakdown: { skills: 0, experience: 40, education: 100 },
        explanation: 'matched 0/2 required skills.',
      },
    ]);

    const res = await request(app)
      .get(`/api/v1/recommendations/candidates?jobId=${job.id}`)
      .set('Cookie', employer.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0]).toMatchObject({
      rank: 1,
      score: 91.2,
      candidate: { id: jobseeker.id, name: 'Seeker' },
    });
    expect(res.body.data[0].applicationId).toBeTruthy();
    expect(res.body.data[1].candidate.name).toBe('Rival Seeker');

    // Job skills + both candidates' profiles were sent to the AI service.
    const [sentJob, sentCandidates] = vi.mocked(aiClient.rankCandidates).mock.calls[0];
    expect(sentJob.required_skills.sort()).toEqual(['AWS', 'TypeScript']);
    expect(sentCandidates).toHaveLength(2);
    expect(sentCandidates.find((c) => c.id === jobseeker.id)?.skills).toEqual(['TypeScript']);
    expect(sentCandidates.find((c) => c.id === rivalSeeker.id)?.experience_years).toBe(2);
  });

  it('keeps applicants secret from rival employers (404) but lets admins in', async () => {
    const { job } = await publishedJob();
    await makeApplication(job, jobseeker);
    vi.mocked(aiClient.rankCandidates).mockResolvedValue([
      {
        candidateId: jobseeker.id,
        rank: 1,
        score: 61.0,
        skillMatch: { score: 0, matchedSkills: [], missingSkills: [] },
        breakdown: { skills: 0, experience: 100, education: 100 },
        explanation: 'job lists no required skills.',
      },
    ]);

    const rival = await request(app)
      .get(`/api/v1/recommendations/candidates?jobId=${job.id}`)
      .set('Cookie', otherEmployer.cookie);
    expect(rival.status).toBe(404);

    const asAdmin = await request(app)
      .get(`/api/v1/recommendations/candidates?jobId=${job.id}`)
      .set('Cookie', admin.cookie);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.data).toHaveLength(1);
  });

  it('requires a jobId and the employer role', async () => {
    const missing = await request(app)
      .get('/api/v1/recommendations/candidates')
      .set('Cookie', employer.cookie);
    expect(missing.status).toBe(400);

    const asSeeker = await request(app)
      .get(`/api/v1/recommendations/candidates?jobId=${crypto.randomUUID()}`)
      .set('Cookie', jobseeker.cookie);
    expect(asSeeker.status).toBe(403);

    const anonymous = await request(app).get('/api/v1/recommendations/candidates');
    expect(anonymous.status).toBe(401);
  });

  it('answers 503 when the AI service is unavailable', async () => {
    const { job } = await publishedJob();
    await makeApplication(job, jobseeker);
    vi.mocked(aiClient.rankCandidates).mockRejectedValue(
      new AppError('AI matching is temporarily unavailable — please try again shortly', 503),
    );

    const res = await request(app)
      .get(`/api/v1/recommendations/candidates?jobId=${job.id}`)
      .set('Cookie', employer.cookie);

    expect(res.status).toBe(503);
  });
});

describe('GET /api/v1/jobs/:id/match', () => {
  it('returns the explainable breakdown for a signed-in jobseeker', async () => {
    const { job } = await publishedJob({ title: 'TypeScript Engineer' });
    await attachSkills(job.id, ['TypeScript', 'Go']);
    await withProfile(jobseeker, ['TypeScript'], { experienceYears: 6 });

    const res = await request(app)
      .get(`/api/v1/jobs/${job.id}/match`)
      .set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      score: 72.5,
      skillMatch: { matchedSkills: ['TypeScript'], missingSkills: ['Go'] },
      breakdown: { skills: 66.7, experience: 100, education: 100 },
    });
    expect(res.body.data.explanation).toContain('required skills');

    const [sentJob, sentCandidate] = vi.mocked(aiClient.matchJob).mock.calls[0];
    expect(sentJob).toMatchObject({ id: job.id, required_skills: ['TypeScript', 'Go'] });
    expect(sentCandidate).toMatchObject({ id: jobseeker.id, skills: ['TypeScript'] });
  });

  it('hides drafts and unknown jobs from jobseekers (404)', async () => {
    const { job } = await publishedJob({ status: 'draft', publishedAt: null });

    const draft = await request(app)
      .get(`/api/v1/jobs/${job.id}/match`)
      .set('Cookie', jobseeker.cookie);
    expect(draft.status).toBe(404);

    const unknown = await request(app)
      .get(`/api/v1/jobs/${crypto.randomUUID()}/match`)
      .set('Cookie', jobseeker.cookie);
    expect(unknown.status).toBe(404);

    const notAUuid = await request(app)
      .get('/api/v1/jobs/not-a-uuid/match')
      .set('Cookie', jobseeker.cookie);
    expect(notAUuid.status).toBe(404);
  });

  it('requires the jobseeker role', async () => {
    const { job } = await publishedJob();

    const asEmployer = await request(app)
      .get(`/api/v1/jobs/${job.id}/match`)
      .set('Cookie', employer.cookie);
    expect(asEmployer.status).toBe(403);

    const anonymous = await request(app).get(`/api/v1/jobs/${job.id}/match`);
    expect(anonymous.status).toBe(401);
  });

  it('answers 503 when the AI service is unavailable', async () => {
    const { job } = await publishedJob();
    vi.mocked(aiClient.matchJob).mockRejectedValue(
      new AppError('AI matching is temporarily unavailable — please try again shortly', 503),
    );

    const res = await request(app)
      .get(`/api/v1/jobs/${job.id}/match`)
      .set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(503);
    expect(res.body.message).toContain('temporarily unavailable');
  });
});
