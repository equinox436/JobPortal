/**
 * API performance benchmark (Phase 8) — seeds a large dataset into the
 * TEST database and times representative read endpoints through the real
 * Express app (no dev server required).
 *
 * Usage (from the repository root):
 *   npx tsx apps/api/scripts/benchmark.ts
 *
 * Paste the printed table into docs/testing/performance.md.
 */

// Must be set before src/config is imported (env validation happens at
// import time). Mirrors apps/api/vitest.config.ts.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://recruit:recruit_dev_password@localhost:5432/recruitment_platform_test';

import { randomUUID } from 'node:crypto';
import request from 'supertest';

const DAYS = 24 * 60 * 60 * 1000;
const NOW = Date.now();

const SKILL_NAMES = [
  'Python', 'Django', 'FastAPI', 'PostgreSQL', 'Redis', 'REST API', 'GraphQL',
  'Docker', 'Kubernetes', 'AWS', 'Terraform', 'CI/CD', 'Git', 'JavaScript',
  'TypeScript', 'React', 'Next.js', 'Node.js', 'Vue', 'HTML', 'CSS', 'Tailwind',
  'Java', 'Spring', 'Go', 'Rust', 'C#', '.NET', 'PHP', 'Laravel', 'Ruby',
  'Rails', 'MongoDB', 'Elasticsearch', 'Kafka', 'RabbitMQ', 'Spark', 'Airflow',
  'Machine Learning', 'TensorFlow', 'PyTorch', 'Data Analysis', 'SQL', 'Excel',
  'Figma', 'UI/UX Design', 'Product Management', 'Agile', 'Scrum', 'DevOps',
  'GitLab', 'Jenkins', 'Nginx', 'Linux', 'Networking', 'Security', 'OAuth',
  'Jest', 'Cypress', 'Playwright',
];

const LOCATIONS = ['Kathmandu', 'Pokhara', 'Lalitpur', 'Remote', 'Bangalore', 'Delhi'];
const STATUSES = [
  'applied', 'screening', 'shortlisted', 'interview_scheduled',
  'interview_completed', 'offered', 'rejected',
];

interface Timed {
  name: string;
  path: string;
  p50: number;
  p95: number;
  max: number;
  mean: number;
  status: number;
}

async function seed(): Promise<void> {
  const { sequelize } = await import('../src/database/connection');
  const { Skill, User, Company, Job, JobSkill, Resume, Application, Notification } =
    await import('../src/database/models');

  await sequelize.sync({ force: true });

  const skills = SKILL_NAMES.map((name) => ({
    id: randomUUID(),
    name,
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  }));
  await Skill.bulkCreate(skills);

  const adminId = randomUUID();
  const employerIds = Array.from({ length: 30 }, () => randomUUID());
  const candidateIds = Array.from({ length: 400 }, () => randomUUID());

  await User.bulkCreate([
    { id: adminId, email: 'bench-admin@recruit.local', passwordHash: 'x', name: 'Bench Admin', role: 'admin', status: 'active' },
    ...employerIds.map((id, i) => ({
      id, email: `bench-employer-${i}@example.com`, passwordHash: 'x', name: `Employer ${i}`, role: 'employer', status: 'active',
    })),
    ...candidateIds.map((id, i) => ({
      id, email: `bench-candidate-${i}@example.com`, passwordHash: 'x', name: `Candidate ${i}`, role: 'jobseeker', status: 'active',
    })),
  ]);

  const companyIds = Array.from({ length: 30 }, () => randomUUID());
  await Company.bulkCreate(
    companyIds.map((id, i) => ({
      id, name: `Bench Co ${i}`, slug: `bench-co-${i}`, status: 'active', createdBy: employerIds[i % employerIds.length],
    })),
  );

  // 1,600 jobs: 1,500 published (spread over 60 days) + 100 drafts.
  const jobIds: string[] = [];
  const jobs = Array.from({ length: 1600 }, (_, i) => {
    const id = randomUUID();
    jobIds.push(id);
    const published = i < 1500;
    const createdAt = new Date(NOW - Math.floor(Math.random() * 60) * DAYS);
    return {
      id,
      title: `${SKILL_NAMES[i % SKILL_NAMES.length]} Engineer ${i}`,
      description: 'Benchmark job description with sufficient length for realistic row sizes. '.repeat(4),
      location: LOCATIONS[i % LOCATIONS.length],
      workplace: ['onsite', 'hybrid', 'remote'][i % 3],
      employment_type: ['full_time', 'part_time', 'contract'][i % 3],
      experience_level: ['entry', 'junior', 'mid', 'senior'][i % 4],
      salaryMin: 30000 + (i % 40) * 1000,
      salaryMax: 60000 + (i % 40) * 1000,
      currency: 'NPR',
      salaryPeriod: 'year',
      status: published ? 'published' : 'draft',
      viewCount: i % 500,
      companyId: companyIds[i % companyIds.length],
      createdBy: employerIds[i % employerIds.length],
      publishedAt: published ? createdAt : null,
      createdAt,
      updatedAt: createdAt,
    };
  });
  await Job.bulkCreate(jobs);

  // ~4 distinct skills per job (deterministic, unique within a job).
  const jobSkills: Array<{ jobId: string; skillId: string }> = [];
  for (const [index, jobId] of jobIds.entries()) {
    for (let k = 0; k < 4; k += 1) {
      jobSkills.push({ jobId, skillId: skills[(index * 7 + k * 13) % skills.length].id });
    }
  }
  await JobSkill.bulkCreate(jobSkills);

  // One resume per candidate (path never touched — benchmark is read-only).
  await Resume.bulkCreate(
    candidateIds.map((userId) => ({
      id: randomUUID(),
      userId,
      originalName: 'resume.pdf',
      fileName: `${randomUUID()}.pdf`,
      mimeType: 'application/pdf',
      size: 50_000,
    })),
  );

  // ~8,000 applications; the benchmark candidate owns 300 of them so the
  // candidate list endpoint has a realistically large page to hydrate.
  const applications: Array<Record<string, unknown>> = [];
  for (const [c, candidateId] of candidateIds.entries()) {
    const count = c === 0 ? 300 : 19;
    for (let t = 0; t < count; t += 1) {
      const jobIndex = (c * 17 + t * 31) % jobIds.length;
      const status = STATUSES[(c + t) % STATUSES.length];
      applications.push({
        id: randomUUID(),
        jobId: jobIds[jobIndex],
        candidateId,
        status,
        resumeId: null,
        createdAt: new Date(NOW - Math.floor(Math.random() * 45) * DAYS),
        updatedAt: new Date(NOW),
      });
    }
  }
  await Application.bulkCreate(applications);

  // 2,500 notifications; 600 land on the benchmark candidate.
  const notifications: Array<Record<string, unknown>> = [];
  for (let i = 0; i < 600; i += 1) {
    notifications.push({
      id: randomUUID(), userId: candidateIds[0], type: 'job_alert',
      title: `New job match ${i}`, body: 'Benchmark notification', link: '/jobseeker/recommended-jobs',
      readAt: i % 3 === 0 ? new Date(NOW) : null, createdAt: new Date(NOW - i * 60_000), updatedAt: new Date(NOW),
    });
  }
  for (let i = 0; i < 1900; i += 1) {
    notifications.push({
      id: randomUUID(), userId: candidateIds[1 + (i % (candidateIds.length - 1))], type: 'application_update',
      title: `Update ${i}`, body: 'Benchmark notification', link: null,
      readAt: i % 2 === 0 ? new Date(NOW) : null, createdAt: new Date(NOW - i * 60_000), updatedAt: new Date(NOW),
    });
  }
  await Notification.bulkCreate(notifications);

  console.log(
    `seeded: ${skills.length} skills · ${1 + 30 + 400} users · ${companyIds.length} companies · ` +
    `${jobs.length} jobs (${jobs.filter((j) => j.status === 'published').length} published) · ` +
    `${jobSkills.length} job_skills · ${applications.length} applications · ${notifications.length} notifications`,
  );
}

async function timeEndpoint(
  app: import('express').Express,
  name: string,
  path: string,
  cookie: string,
  iterations = 30,
): Promise<Timed> {
  const timings: number[] = [];
  let status = 0;

  for (let i = 0; i < iterations + 3; i += 1) {
    const started = process.hrtime.bigint();
    const res = await request(app).get(path).set('Cookie', cookie);
    const elapsed = Number(process.hrtime.bigint() - started) / 1e6;
    status = res.status;
    if (res.status !== 200) {
      throw new Error(`${name} → HTTP ${res.status}: ${JSON.stringify(res.body).slice(0, 300)}`);
    }
    if (i >= 3) timings.push(elapsed); // warm-up excluded
  }

  const sorted = [...timings].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  return {
    name,
    path,
    status,
    p50: at(0.5),
    p95: at(0.95),
    max: sorted[sorted.length - 1],
    mean: timings.reduce((sum, v) => sum + v, 0) / timings.length,
  };
}

async function main(): Promise<void> {
  const { createApp } = await import('../src/app');
  const { signAccessToken } = await import('../src/utils/token');
  const { User } = await import('../src/database/models');
  const { sequelize } = await import('../src/database/connection');

  await seed();

  const admin = (await User.findOne({ where: { email: 'bench-admin@recruit.local' } }))!;
  const candidate = (await User.findOne({ where: { email: 'bench-candidate-0@example.com' } }))!;
  const adminCookie = `accessToken=${signAccessToken(admin.id, 'admin')}`;
  const candidateCookie = `accessToken=${signAccessToken(candidate.id, 'jobseeker')}`;
  const publicCookie = `accessToken=${signAccessToken(candidate.id, 'jobseeker')}`;

  const app = createApp();
  const skillSlugs = ['python', 'react'].join(',');

  const results: Timed[] = [];
  results.push(await timeEndpoint(app, 'Public job search (page 1)', '/api/v1/jobs?page=1&pageSize=20', publicCookie));
  results.push(await timeEndpoint(app, 'Filtered search (q + skills + location)', `/api/v1/jobs?q=engineer&skills=${skillSlugs}&location=Kathmandu&pageSize=20`, publicCookie));
  results.push(await timeEndpoint(app, 'Candidate applications (300 owned, hydrated)', '/api/v1/applications/mine?pageSize=50', candidateCookie));
  results.push(await timeEndpoint(app, 'Notifications (600 owned, unread count)', '/api/v1/notifications?pageSize=20', candidateCookie));
  results.push(await timeEndpoint(app, 'Admin dashboard (12 aggregate counts)', '/api/v1/admin/dashboard', adminCookie));
  results.push(await timeEndpoint(app, 'Admin job list (company include + counts)', '/api/v1/admin/jobs?pageSize=50', adminCookie));

  console.log('\n| Endpoint | p50 (ms) | p95 (ms) | max (ms) | mean (ms) |');
  console.log('| --- | --- | --- | --- | --- |');
  for (const r of results) {
    console.log(`| ${r.name} | ${r.p50.toFixed(1)} | ${r.p95.toFixed(1)} | ${r.max.toFixed(1)} | ${r.mean.toFixed(1)} |`);
  }

  await sequelize.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
