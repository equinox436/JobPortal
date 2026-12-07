/**
 * Job business rules: public search, ownership, lifecycle transitions.
 *
 * Public visibility: only `published` jobs whose company is `active` are
 * returned by search/detail for anonymous visitors.
 */

import { literal, Op, type Order, type WhereOptions } from 'sequelize';
import type { JobDTO, Paginated, Skill as SkillDTO } from '@recruit/shared-types';
import { canTransitionJobStatus } from '@recruit/shared-types';
import { Company, Job, JobSkill, Skill } from '../../database/models';
import { AppError } from '../../utils/AppError';
import { isUuid } from '../../utils/is-uuid';
import * as subscriptionService from '../subscriptions/service';
import type { CreateJobInput, JobSearchInput, UpdateJobInput } from './schemas';

/** Company columns needed for ownership checks + the embedded DTO summary. */
export const COMPANY_ATTRIBUTES = ['id', 'name', 'slug', 'logoUrl', 'status', 'createdBy'] as const;

function toSkillDTO(skill: Skill): SkillDTO {
  return { id: skill.id, name: skill.name, slug: skill.slug, category: skill.category };
}

export function toJobDTO(job: Job, skills: Skill[]): JobDTO {
  const company = job.company
    ? { id: job.company.id, name: job.company.name, slug: job.company.slug, logoUrl: job.company.logoUrl }
    : undefined;

  return {
    id: job.id,
    title: job.title,
    description: job.description,
    location: job.location,
    workplace: job.workplace,
    employmentType: job.employmentType,
    experienceLevel: job.experienceLevel,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    currency: job.currency,
    salaryPeriod: job.salaryPeriod,
    status: job.status,
    viewCount: job.viewCount,
    companyId: job.companyId,
    company,
    skills: skills.map(toSkillDTO),
    publishedAt: job.publishedAt ? job.publishedAt.toISOString() : null,
    createdAt: job.createdAt.toISOString(),
    updatedAt: job.updatedAt.toISOString(),
  };
}

/** Batch-loads skills for a page of jobs (one junction query — no N+1). */
export async function skillsByJobIds(jobIds: string[]): Promise<Map<string, Skill[]>> {
  const result = new Map<string, Skill[]>();
  if (jobIds.length === 0) return result;
  jobIds.forEach((id) => result.set(id, []));

  const links = await JobSkill.findAll({ where: { jobId: { [Op.in]: jobIds } } });
  if (links.length === 0) return result;

  const skillIds = [...new Set(links.map((link) => link.skillId))];
  const skills = await Skill.findAll({
    where: { id: { [Op.in]: skillIds } },
    order: [['name', 'ASC']],
  });
  const byId = new Map(skills.map((skill) => [skill.id, skill]));

  for (const link of links) {
    const skill = byId.get(link.skillId);
    if (skill) result.get(link.jobId)?.push(skill);
  }
  return result;
}

/** Validates skill ids and returns the unique list. */
async function assertSkillsExist(skillIds: string[]): Promise<string[]> {
  const unique = [...new Set(skillIds)];
  if (unique.length === 0) return unique;

  const count = await Skill.count({ where: { id: { [Op.in]: unique } } });
  if (count !== unique.length) {
    throw new AppError('One or more selected skills do not exist', 400);
  }
  return unique;
}

async function replaceJobSkills(jobId: string, skillIds: string[]): Promise<void> {
  const unique = await assertSkillsExist(skillIds);
  await JobSkill.destroy({ where: { jobId } });
  if (unique.length > 0) {
    await JobSkill.bulkCreate(unique.map((skillId) => ({ jobId, skillId })));
  }
}

/**
 * Public search. Skill filter semantics: a job matches if it has AT LEAST
 * one of the requested skills (OR). Relevance/AND matching and AI scoring
 * arrive in Phase 6.
 */
export async function searchJobs(input: JobSearchInput): Promise<Paginated<JobDTO>> {
  const skillSlugs = (input.skills ?? '')
    .split(',')
    .map((slug) => slug.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 10);

  const conditions: WhereOptions<Job>[] = [{ status: 'published' }];
  if (input.q) {
    conditions.push({
      [Op.or]: [
        { title: { [Op.iLike]: `%${input.q}%` } },
        { description: { [Op.iLike]: `%${input.q}%` } },
      ],
    });
  }
  if (input.location) conditions.push({ location: { [Op.iLike]: `%${input.location}%` } });
  if (input.employmentType) conditions.push({ employmentType: input.employmentType });
  if (input.workplace) conditions.push({ workplace: input.workplace });
  if (input.experienceLevel) conditions.push({ experienceLevel: input.experienceLevel });
  if (input.minSalary != null) conditions.push({ salaryMax: { [Op.gte]: input.minSalary } });
  if (input.company) conditions.push({ companyId: input.company });

  const order: Order =
    input.sort === 'salary'
      ? [literal('"salary_max" DESC NULLS LAST'), ['publishedAt', 'DESC']]
      : [['publishedAt', 'DESC']];

  const { rows, count } = await Job.findAndCountAll({
    where: { [Op.and]: conditions },
    include: [
      {
        model: Company,
        as: 'company',
        attributes: [...COMPANY_ATTRIBUTES],
        required: true,
        where: { status: 'active' },
      },
      // Join-only when filtering; chips are loaded in one batched query below.
      ...(skillSlugs.length > 0
        ? [
            {
              model: Skill,
              as: 'skills',
              attributes: [],
              required: true,
              where: { slug: { [Op.in]: skillSlugs } },
            },
          ]
        : []),
    ],
    order,
    limit: input.pageSize,
    offset: (input.page - 1) * input.pageSize,
    distinct: true,
  });

  const skillsByJob = await skillsByJobIds(rows.map((job) => job.id));

  return {
    items: rows.map((job) => toJobDTO(job, skillsByJob.get(job.id) ?? [])),
    meta: {
      total: count,
      page: input.page,
      pageSize: input.pageSize,
      totalPages: Math.max(1, Math.ceil(count / input.pageSize)),
    },
  };
}

/** The caller's own company (employers own exactly one company today). */
export async function findOwnCompany(userId: string): Promise<Company | null> {
  return Company.findOne({ where: { createdBy: userId } });
}

/** Creates a draft job (+ skills) in the caller's own company. */
export async function createJob(
  owner: { id: string },
  input: CreateJobInput,
): Promise<{ job: Job; skills: Skill[] }> {
  const company = await findOwnCompany(owner.id);
  if (!company) {
    throw new AppError('Create your company before posting jobs', 400);
  }
  if (company.status !== 'active') {
    throw new AppError('Your company is pending admin verification — jobs cannot be posted yet', 403);
  }

  const { skillIds, ...fields } = input;
  const job = await Job.create({
    ...fields,
    companyId: company.id,
    createdBy: owner.id,
  });
  // Attach the already-loaded company so the response DTO includes it.
  job.company = company;
  await replaceJobSkills(job.id, skillIds);

  const skills = (await skillsByJobIds([job.id])).get(job.id) ?? [];
  return { job, skills };
}

/**
 * Loads a job for an owner action. Non-owners get 404 for non-published
 * listings (existence is secret) and 403 for published ones (public info).
 */
export async function loadOwnedJob(jobId: string, viewer: { id: string; role: string }): Promise<Job> {
  const job = isUuid(jobId)
    ? await Job.findByPk(jobId, {
        include: [{ model: Company, as: 'company', attributes: [...COMPANY_ATTRIBUTES] }],
      })
    : null;

  if (!job || !job.company) throw new AppError('Job not found', 404);

  const isOwner = job.company.createdBy === viewer.id;
  const isAdmin = viewer.role === 'admin';
  if (!isOwner && !isAdmin) {
    throw new AppError(job.status === 'published' ? 'You do not own this job' : 'Job not found', job.status === 'published' ? 403 : 404);
  }
  return job;
}

/** Applies a partial update; skillIds (when present) replaces the skill set. */
export async function updateJob(job: Job, input: UpdateJobInput): Promise<Job> {
  const { skillIds, ...fields } = input;

  if (fields.title !== undefined) job.title = fields.title;
  if (fields.description !== undefined) job.description = fields.description;
  if (fields.location !== undefined) job.location = fields.location;
  if (fields.workplace !== undefined) job.workplace = fields.workplace;
  if (fields.employmentType !== undefined) job.employmentType = fields.employmentType;
  if (fields.experienceLevel !== undefined) job.experienceLevel = fields.experienceLevel;
  if (fields.salaryMin !== undefined) job.salaryMin = fields.salaryMin;
  if (fields.salaryMax !== undefined) job.salaryMax = fields.salaryMax;
  if (fields.currency !== undefined) job.currency = fields.currency;
  if (fields.salaryPeriod !== undefined) job.salaryPeriod = fields.salaryPeriod;
  await job.save();

  if (skillIds !== undefined) await replaceJobSkills(job.id, skillIds);
  return job;
}

/** draft → published (or closed → published). Company must be active. */
export async function publishJob(job: Job): Promise<Job> {
  if (!canTransitionJobStatus(job.status, 'published')) {
    throw new AppError(`Cannot publish a job in status "${job.status}"`, 400);
  }

  const company = await Company.findByPk(job.companyId);
  if (!company || company.status !== 'active') {
    throw new AppError('Your company is pending admin verification', 403);
  }

  // Plan gate: the free plan caps concurrent published jobs (Pro is
  // unlimited). The current job is not yet published, so it is not
  // counted against the limit here.
  const subscription = await subscriptionService.stateFor(job.companyId);
  if (subscription.jobLimitRemaining !== null && subscription.jobLimitRemaining <= 0) {
    throw new AppError(
      `Free plan limit reached (${subscription.plan.jobLimit} published jobs) — upgrade to Pro to publish more`,
      403,
    );
  }

  job.status = 'published';
  job.publishedAt = new Date();
  await job.save();
  return job;
}

/** published → closed (reopen with publish). */
export async function closeJob(job: Job): Promise<Job> {
  if (!canTransitionJobStatus(job.status, 'closed')) {
    throw new AppError(`Cannot close a job in status "${job.status}"`, 400);
  }
  job.status = 'closed';
  await job.save();
  return job;
}
