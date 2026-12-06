/**
 * Data fixtures for Phase 4 tests. Builds rows directly (fast — no
 * bcrypt/HTTP round-trips) and mints access-token cookies straight from
 * the JWT utility, so only auth-flow tests go through /auth/login.
 */

import { randomUUID } from 'node:crypto';
import type { ApplicationStatus, UserRole } from '@recruit/shared-types';
import { Application, ApplicationStatusHistory, Company, Job, Resume, Skill, User } from '../../src/database/models';
import { signAccessToken } from '../../src/utils/token';

export interface TestUser {
  id: string;
  email: string;
  role: UserRole;
  /** Ready-to-send Cookie header with a valid access token. */
  cookie: string;
}

export async function makeUser(
  overrides: Partial<{ name: string; email: string; role: UserRole }> = {},
): Promise<TestUser> {
  const user = await User.create({
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? `user-${randomUUID()}@example.com`,
    passwordHash: 'not-a-real-hash-tests-do-not-login',
    role: overrides.role ?? 'jobseeker',
  });

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    cookie: `accessToken=${signAccessToken(user.id, user.role)}`,
  };
}

export async function makeCompany(
  owner: TestUser,
  overrides: Partial<{ name: string; status: 'pending' | 'active' | 'rejected' }> = {},
): Promise<Company> {
  return Company.create({
    name: overrides.name ?? `Company ${randomUUID().slice(0, 8)}`,
    slug: `company-${randomUUID().slice(0, 12)}`,
    status: overrides.status ?? 'active',
    createdBy: owner.id,
  });
}

export async function makeJob(
  company: Company,
  owner: TestUser,
  overrides: Partial<{
    title: string;
    description: string;
    location: string;
    status: 'draft' | 'published' | 'closed' | 'expired';
    employmentType: 'full_time' | 'part_time' | 'contract' | 'internship' | 'temporary';
    workplace: 'onsite' | 'hybrid' | 'remote';
    experienceLevel: 'entry' | 'junior' | 'mid' | 'senior' | 'lead' | 'executive';
    salaryMin: number | null;
    salaryMax: number | null;
    publishedAt: Date | null;
  }> = {},
): Promise<Job> {
  return Job.create({
    title: overrides.title ?? `Senior Engineer ${randomUUID().slice(0, 6)}`,
    description:
      overrides.description ??
      'We are looking for an experienced engineer to join our growing team and ship impactful work.',
    location: overrides.location ?? 'Kathmandu',
    status: overrides.status ?? 'draft',
    employmentType: overrides.employmentType ?? 'full_time',
    workplace: overrides.workplace ?? 'onsite',
    experienceLevel: overrides.experienceLevel ?? 'mid',
    salaryMin: overrides.salaryMin ?? null,
    salaryMax: overrides.salaryMax ?? null,
    publishedAt: overrides.publishedAt ?? null,
    companyId: company.id,
    createdBy: owner.id,
  });
}

/** Creates skills in the dictionary (idempotent-ish: unique names per call). */
export async function makeSkills(names: string[]): Promise<Skill[]> {
  return Skill.bulkCreate(
    names.map((name) => ({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-') })),
  );
}

/** Creates an application directly (with its initial audit entry). */
export async function makeApplication(
  job: Job,
  candidate: TestUser,
  overrides: Partial<{
    status: ApplicationStatus;
    coverLetter: string | null;
    resumeId: string | null;
  }> = {},
): Promise<Application> {
  const application = await Application.create({
    jobId: job.id,
    candidateId: candidate.id,
    status: overrides.status ?? 'applied',
    coverLetter: overrides.coverLetter ?? 'I would love to build this product with your team.',
    resumeId: overrides.resumeId ?? null,
  });
  await ApplicationStatusHistory.create({
    applicationId: application.id,
    fromStatus: null,
    toStatus: application.status,
    changedBy: candidate.id,
  });
  return application;
}

/** Creates a resume row directly (no file on disk unless one is written too). */
export async function makeResume(
  owner: TestUser,
  overrides: Partial<{ originalName: string; fileName: string; mimeType: string; size: number }> = {},
): Promise<Resume> {
  return Resume.create({
    userId: owner.id,
    originalName: overrides.originalName ?? 'candidate-cv.pdf',
    fileName: overrides.fileName ?? `${randomUUID()}.pdf`,
    mimeType: overrides.mimeType ?? 'application/pdf',
    size: overrides.size ?? 2048,
  });
}
