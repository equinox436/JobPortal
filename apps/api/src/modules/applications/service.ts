import type {
  ApplicationDTO,
  ApplicationStatus,
  ApplicationStatusHistoryDTO,
  Paginated,
} from '@recruit/shared-types';
import { canTransition } from '@recruit/shared-types';
import { Op, type WhereOptions } from 'sequelize';
import {
  Application,
  ApplicationStatusHistory,
  Company,
  Job,
  JobseekerProfile,
  Resume,
  User,
} from '../../database/models';
import type { UserRole } from '@recruit/shared-types';
import { AppError } from '../../utils/AppError';
import { notifySafe } from '../notifications/service';
import type { CreateApplicationInput, ListApplicationsInput } from './schemas';

/** Viewer identity used for scoping decisions. */
interface Viewer {
  id: string;
  role: UserRole;
}

/** Attributes + includes reused across queries (job with company). */
const JOB_ATTRIBUTES = ['id', 'title', 'companyId'] as const;

function jobInclude() {
  return [
    {
      model: Job,
      as: 'job',
      attributes: [...JOB_ATTRIBUTES],
      include: [{ model: Company, as: 'company', attributes: ['id', 'name', 'slug', 'status', 'createdBy'] }],
    },
  ];
}

function candidateInclude() {
  return [
    {
      model: User,
      as: 'candidate',
      attributes: ['id', 'name', 'email'],
      include: [{ model: JobseekerProfile, as: 'profile', attributes: ['headline', 'location'] }],
    },
  ];
}

function resumeInclude() {
  return [{ model: Resume, as: 'resume', attributes: ['id', 'originalName', 'mimeType', 'size'] }];
}

export function toApplicationDTO(app: Application): ApplicationDTO {
  const profile = app.candidate?.profile ?? null;
  return {
    id: app.id,
    jobId: app.jobId,
    candidateId: app.candidateId,
    resumeId: app.resumeId,
    coverLetter: app.coverLetter,
    status: app.status,
    job: app.job
      ? {
          id: app.job.id,
          title: app.job.title,
          companyId: app.job.companyId,
          ...(app.job.company
            ? { company: { id: app.job.company.id, name: app.job.company.name, slug: app.job.company.slug } }
            : {}),
        }
      : undefined,
    candidate: app.candidate
      ? {
          id: app.candidate.id,
          name: app.candidate.name,
          email: app.candidate.email,
          headline: profile?.headline ?? null,
          location: profile?.location ?? null,
        }
      : undefined,
    resume: app.resume
      ? {
          id: app.resume.id,
          originalName: app.resume.originalName,
          mimeType: app.resume.mimeType,
          size: app.resume.size,
          downloadUrl: `/api/v1/resumes/${app.resume.id}/download`,
        }
      : null,
    createdAt: app.createdAt.toISOString(),
    updatedAt: app.updatedAt.toISOString(),
  };
}

function toHistoryDTO(row: ApplicationStatusHistory): ApplicationStatusHistoryDTO {
  return {
    id: row.id,
    applicationId: row.applicationId,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    changedBy: row.changedBy,
    changedByName: row.changer?.name,
    changedAt: row.changedAt.toISOString(),
  };
}

/** Full load used by detail/history/updates. */
async function loadWithIncludes(id: string): Promise<Application | null> {
  return Application.findByPk(id, {
    include: [
      ...jobInclude(),
      ...candidateInclude(),
      ...resumeInclude(),
      {
        model: ApplicationStatusHistory,
        as: 'statusHistory',
        include: [{ model: User, as: 'changer', attributes: ['id', 'name'] }],
        order: [['changedAt', 'ASC']],
      },
    ],
  });
}

/**
 * Loads an application visible to the viewer: the candidate themselves,
 * employers who own the job's company, or admins. Everyone else gets 404
 * (existence is secret).
 */
async function loadForViewer(id: string, viewer: Viewer): Promise<Application> {
  const app = await loadWithIncludes(id);
  if (!app) throw new AppError('Application not found', 404);

  const isCandidate = app.candidateId === viewer.id;
  const isEmployer =
    viewer.role === 'employer' &&
    !!app.job?.company &&
    app.job.company.createdBy === viewer.id;
  const isAdmin = viewer.role === 'admin';

  if (!isCandidate && !isEmployer && !isAdmin) {
    throw new AppError('Application not found', 404);
  }
  return app;
}

/**
 * Submits an application. Rules: the job must be published at an active
 * company, the resume (if any) must belong to the candidate, and only one
 * application per (job, candidate) exists.
 */
export async function createApplication(candidateId: string, input: CreateApplicationInput): Promise<ApplicationDTO> {
  const job = await Job.findByPk(input.jobId, {
    include: [{ model: Company, as: 'company', attributes: ['id', 'name', 'slug', 'status'] }],
  });
  if (!job || !job.company || job.status !== 'published' || job.company.status !== 'active') {
    throw new AppError('Job not found', 404);
  }

  if (input.resumeId) {
    const resume = await Resume.findByPk(input.resumeId);
    if (!resume || resume.userId !== candidateId || resume.deletedAt) {
      throw new AppError('Resume not found', 404);
    }
  }

  const existing = await Application.findOne({ where: { jobId: job.id, candidateId } });
  if (existing) throw new AppError('You have already applied to this job', 409);

  const application = await Application.create({
    jobId: job.id,
    candidateId,
    resumeId: input.resumeId ?? null,
    coverLetter: input.coverLetter ?? null,
    status: 'applied',
  });
  await ApplicationStatusHistory.create({
    applicationId: application.id,
    fromStatus: null,
    toStatus: 'applied',
    changedBy: candidateId,
  });

  const fresh = await loadWithIncludes(application.id);
  const dto = toApplicationDTO(fresh!);

  // Notify the employer that a candidate applied (awaited, never throws).
  await notifySafe({
    userId: job.createdBy,
    type: 'application_submitted',
    title: `New application: ${job.title}`,
    body: dto.candidate ? `${dto.candidate.name} applied to ${job.title}` : `A candidate applied to ${job.title}`,
    link: `/employer/candidates`,
  });

  return dto;
}

/** The candidate's own applications, newest first. */
export async function listMine(
  candidateId: string,
  query: ListApplicationsInput,
): Promise<Paginated<ApplicationDTO>> {
  const conditions: WhereOptions[] = [{ candidateId }];
  if (query.status) conditions.push({ status: query.status });
  if (query.jobId) conditions.push({ jobId: query.jobId });

  const { rows, count } = await Application.findAndCountAll({
    where: { [Op.and]: conditions },
    include: [...jobInclude(), ...resumeInclude()],
    order: [['createdAt', 'DESC']],
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  return {
    items: rows.map(toApplicationDTO),
    meta: {
      total: count,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(count / query.pageSize)),
    },
  };
}

/** Employers see applicants across their own company's jobs; admins see all. */
export async function listForEmployer(
  viewer: Viewer,
  query: ListApplicationsInput,
): Promise<Paginated<ApplicationDTO>> {
  const conditions: WhereOptions[] = [];
  if (query.status) conditions.push({ status: query.status });

  if (viewer.role !== 'admin') {
    const companies = await Company.findAll({ where: { createdBy: viewer.id }, attributes: ['id'] });
    const jobs = await Job.findAll({
      where: { companyId: { [Op.in]: companies.map((c) => c.id) } },
      attributes: ['id'],
    });
    const jobIds = jobs.map((j) => j.id);

    if (query.jobId) {
      // Scoped away → the job (and its applicants) don't exist for this viewer.
      if (!jobIds.includes(query.jobId)) throw new AppError('Job not found', 404);
      conditions.push({ jobId: query.jobId });
    } else {
      if (jobIds.length === 0) {
        return {
          items: [],
          meta: { total: 0, page: query.page, pageSize: query.pageSize, totalPages: 1 },
        };
      }
      conditions.push({ jobId: { [Op.in]: jobIds } });
    }
  } else if (query.jobId) {
    conditions.push({ jobId: query.jobId });
  }

  const { rows, count } = await Application.findAndCountAll({
    where: { [Op.and]: conditions },
    include: [...jobInclude(), ...candidateInclude(), ...resumeInclude()],
    order: [['createdAt', 'DESC']],
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  return {
    items: rows.map(toApplicationDTO),
    meta: {
      total: count,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(count / query.pageSize)),
    },
  };
}

export async function getDetail(id: string, viewer: Viewer): Promise<ApplicationDTO> {
  return toApplicationDTO(await loadForViewer(id, viewer));
}

export async function getHistory(id: string, viewer: Viewer): Promise<ApplicationStatusHistoryDTO[]> {
  const app = await loadForViewer(id, viewer);
  const rows = [...(app.statusHistory ?? [])].sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime());
  return rows.map(toHistoryDTO);
}

/**
 * Moves an application along the pipeline. Validated against
 * APPLICATION_STATUS_TRANSITIONS; every change is recorded in the audit log.
 */
export async function updateStatus(
  id: string,
  viewer: Viewer,
  toStatus: ApplicationStatus,
): Promise<ApplicationDTO> {
  const app = await loadForViewer(id, viewer);
  const fromStatus = app.status;

  if (fromStatus === toStatus) {
    throw new AppError(`Application is already "${toStatus}"`, 400);
  }
  if (!canTransition(fromStatus, toStatus)) {
    throw new AppError(`Cannot move application from "${fromStatus}" to "${toStatus}"`, 400);
  }

  app.status = toStatus;
  await app.save();
  await ApplicationStatusHistory.create({
    applicationId: app.id,
    fromStatus,
    toStatus,
    changedBy: viewer.id,
  });

  // Notify the candidate of the pipeline move (awaited, never throws).
  // The status endpoint is employer/admin-only, so the viewer is never
  // the candidate — no self-notification risk.
  await notifySafe({
    userId: app.candidateId,
    type: 'application_status',
    title: `Application ${toStatus.replace(/_/g, ' ')}`,
    body: app.job ? `Your application for "${app.job.title}" moved to ${toStatus.replace(/_/g, ' ')}.` : null,
    link: '/jobseeker/applications',
  });

  return toApplicationDTO(app);
}

/** Records a pipeline change (used by the interviews module too). */
export async function recordTransition(
  applicationId: string,
  fromStatus: ApplicationStatus,
  toStatus: ApplicationStatus,
  changedBy: string,
): Promise<void> {
  await ApplicationStatusHistory.create({ applicationId, fromStatus, toStatus, changedBy });
}
