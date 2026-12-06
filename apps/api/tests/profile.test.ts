/**
 * Phase 4 — jobseeker profile + skills dictionary tests.
 */

import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { JobseekerProfile, Skill } from '../src/database/models';
import { makeSkills, makeUser, type TestUser } from './helpers/fixtures';
import { resetDatabase, setupTestDatabase, teardownTestDatabase } from './helpers/test-db';

const app = createApp();

let jobseeker: TestUser;
let employer: TestUser;
let skillIds: string[];

beforeAll(async () => {
  await setupTestDatabase();
  await Skill.destroy({ where: {}, force: true });
  const skills = await makeSkills(['Python', 'React', 'PostgreSQL']);
  skillIds = skills.map((skill) => skill.id);
});

afterAll(async () => {
  await teardownTestDatabase();
});

beforeEach(async () => {
  await resetDatabase();
  jobseeker = await makeUser({ role: 'jobseeker', name: 'Profile Owner' });
  employer = await makeUser({ role: 'employer', name: 'Some Employer' });
});

describe('GET /api/v1/skills', () => {
  it('lists the skills dictionary (public)', async () => {
    const res = await request(app).get('/api/v1/skills');
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(3);
    expect(res.body.data[0]).toHaveProperty('slug');
    expect(res.body.data[0]).not.toHaveProperty('createdAt'); // trimmed DTO
  });

  it('filters by keyword', async () => {
    const res = await request(app).get('/api/v1/skills').query({ q: 'react' });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].name).toBe('React');
  });
});

describe('GET /api/v1/jobseekers/profile', () => {
  it('creates an empty profile on first access', async () => {
    const res = await request(app).get('/api/v1/jobseekers/profile').set('Cookie', jobseeker.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ userId: jobseeker.id, experienceYears: 0, skills: [] });
    expect(await JobseekerProfile.count({ where: { userId: jobseeker.id } })).toBe(1);
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/v1/jobseekers/profile');
    expect(res.status).toBe(401);
  });

  it('rejects non-jobseeker roles', async () => {
    const res = await request(app).get('/api/v1/jobseekers/profile').set('Cookie', employer.cookie);
    expect(res.status).toBe(403);
  });
});

describe('PUT /api/v1/jobseekers/profile', () => {
  it('replaces all structured fields', async () => {
    const payload = {
      headline: 'Backend Engineer',
      summary: 'I build APIs and love databases.',
      location: 'Pokhara',
      phone: '+977-9800000000',
      experienceYears: 4,
      educationLevel: 'bachelors',
      links: { linkedin: 'https://linkedin.com/in/test', github: 'https://github.com/test' },
    };

    const res = await request(app)
      .put('/api/v1/jobseekers/profile')
      .set('Cookie', jobseeker.cookie)
      .send(payload);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject(payload);
    expect(res.body.data.links.website).toBeUndefined();

    // Persisted
    const again = await request(app).get('/api/v1/jobseekers/profile').set('Cookie', jobseeker.cookie);
    expect(again.body.data.headline).toBe('Backend Engineer');
  });

  it('rejects an invalid link URL', async () => {
    const res = await request(app)
      .put('/api/v1/jobseekers/profile')
      .set('Cookie', jobseeker.cookie)
      .send({ links: { github: 'not-a-url' } });

    expect(res.status).toBe(400);
    expect(res.body.errors?.[0]?.field).toBe('links.github');
  });

  it('rejects an unknown education level', async () => {
    const res = await request(app)
      .put('/api/v1/jobseekers/profile')
      .set('Cookie', jobseeker.cookie)
      .send({ educationLevel: 'high-school' });
    expect(res.status).toBe(400);
  });
});

describe('PUT /api/v1/jobseekers/profile/skills', () => {
  it('replaces the full skill set', async () => {
    const first = await request(app)
      .put('/api/v1/jobseekers/profile/skills')
      .set('Cookie', jobseeker.cookie)
      .send({ skillIds: skillIds.slice(0, 2) });
    expect(first.status).toBe(200);
    expect(first.body.data.skills).toHaveLength(2);

    const second = await request(app)
      .put('/api/v1/jobseekers/profile/skills')
      .set('Cookie', jobseeker.cookie)
      .send({ skillIds: skillIds.slice(2) });
    expect(second.status).toBe(200);
    expect(second.body.data.skills).toHaveLength(1);
    expect(second.body.data.skills[0].name).toBe('PostgreSQL');
  });

  it('rejects unknown skill ids', async () => {
    const res = await request(app)
      .put('/api/v1/jobseekers/profile/skills')
      .set('Cookie', jobseeker.cookie)
      .send({ skillIds: ['00000000-0000-4000-8000-000000000000'] });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('do not exist');
  });

  it('accepts an empty list (clears skills)', async () => {
    await request(app)
      .put('/api/v1/jobseekers/profile/skills')
      .set('Cookie', jobseeker.cookie)
      .send({ skillIds });

    const res = await request(app)
      .put('/api/v1/jobseekers/profile/skills')
      .set('Cookie', jobseeker.cookie)
      .send({ skillIds: [] });

    expect(res.status).toBe(200);
    expect(res.body.data.skills).toHaveLength(0);
  });
});
