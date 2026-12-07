/** Job controllers — HTTP layer over ./service (search + lifecycle rules). */

import type { Request, Response } from 'express';
import { Company, Job } from '../../database/models';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/AppError';
import { isUuid } from '../../utils/is-uuid';
import * as jobService from './service';
import { COMPANY_ATTRIBUTES } from './service';
import * as recommendationService from '../recommendations/service';
import type { CreateJobInput, JobSearchInput, UpdateJobInput } from './schemas';

function viewerOf(req: Request): { id: string; role: string } {
  if (!req.user) throw new AppError('Authentication required', 401);
  return req.user;
}

/** GET /api/v1/jobs — public search (published jobs, active companies). */
export const search = asyncHandler(async (req: Request, res: Response) => {
  const input = (req.validated?.query ?? {}) as JobSearchInput;
  res.json({ success: true, data: await jobService.searchJobs(input) });
});

/** GET /api/v1/jobs/mine — employer's own listings (all statuses). */
export const mine = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);

  const company = await jobService.findOwnCompany(viewer.id);
  if (!company) {
    res.json({
      success: true,
      data: { items: [], meta: { total: 0, page: 1, pageSize: 20, totalPages: 1 } },
    });
    return;
  }

  const { rows, count } = await Job.findAndCountAll({
    where: { companyId: company.id },
    order: [['createdAt', 'DESC']],
    limit: 20,
  });

  const skillsByJob = await jobService.skillsByJobIds(rows.map((job) => job.id));
  res.json({
    success: true,
    data: {
      items: rows.map((job) => jobService.toJobDTO(job, skillsByJob.get(job.id) ?? [])),
      meta: { total: count, page: 1, pageSize: 20, totalPages: Math.max(1, Math.ceil(count / 20)) },
    },
  });
});

/** POST /api/v1/jobs — creates a draft in the caller's own company. */
export const create = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.body ?? {}) as CreateJobInput;

  const { job, skills } = await jobService.createJob(viewer, input);
  res.status(201).json({
    success: true,
    data: jobService.toJobDTO(job, skills),
    message: 'Job created as draft',
  });
});

/** GET /api/v1/jobs/:id — public detail (drafts visible to owner/admin only). */
export const detail = asyncHandler(async (req: Request, res: Response) => {
  const jobId = String(req.params.id);
  const job = isUuid(jobId)
    ? await Job.findByPk(jobId, {
        include: [{ model: Company, as: 'company', attributes: [...COMPANY_ATTRIBUTES] }],
      })
    : null;
  if (!job || !job.company) throw new AppError('Job not found', 404);

  const viewer = req.user ?? null;
  const isOwner = viewer?.id === job.company.createdBy;
  const isAdmin = viewer?.role === 'admin';
  const isPublic = job.status === 'published' && job.company.status === 'active';

  if (!isPublic && !isOwner && !isAdmin) {
    throw new AppError('Job not found', 404);
  }

  // View counter: fire-and-forget so a failed save never breaks the read.
  if (isPublic) {
    void job.increment('viewCount').catch(() => undefined);
  }

  const skills = (await jobService.skillsByJobIds([job.id])).get(job.id) ?? [];
  res.json({ success: true, data: jobService.toJobDTO(job, skills) });
});

/** GET /api/v1/jobs/:id/match — the caller's AI compatibility score. */
export const match = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const data = await recommendationService.matchJobFor(viewer, String(req.params.id));
  res.json({ success: true, data });
});

/** PATCH /api/v1/jobs/:id — owner edits fields/skills. */
export const update = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const job = await jobService.loadOwnedJob(String(req.params.id), viewer);
  const input = (req.validated?.body ?? {}) as UpdateJobInput;

  await jobService.updateJob(job, input);
  const skills = (await jobService.skillsByJobIds([job.id])).get(job.id) ?? [];

  res.json({ success: true, data: jobService.toJobDTO(job, skills), message: 'Job updated' });
});

/** POST /api/v1/jobs/:id/publish — draft → published. */
export const publish = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const job = await jobService.loadOwnedJob(String(req.params.id), viewer);

  await jobService.publishJob(job);
  const skills = (await jobService.skillsByJobIds([job.id])).get(job.id) ?? [];

  // Smart job alerts: score the new listing against jobseeker profiles
  // and notify the best fits. Fire-and-forget — a down AI service just
  // means no alerts this time (never affects the publish response).
  void recommendationService.alertAboutNewJob(job).catch(() => undefined);

  res.json({ success: true, data: jobService.toJobDTO(job, skills), message: 'Job published' });
});

/** POST /api/v1/jobs/:id/close — published → closed. */
export const close = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const job = await jobService.loadOwnedJob(String(req.params.id), viewer);

  await jobService.closeJob(job);
  const skills = (await jobService.skillsByJobIds([job.id])).get(job.id) ?? [];

  res.json({ success: true, data: jobService.toJobDTO(job, skills), message: 'Job closed' });
});

/** DELETE /api/v1/jobs/:id — soft delete (paranoid). */
export const remove = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const job = await jobService.loadOwnedJob(String(req.params.id), viewer);

  await job.destroy();
  res.json({ success: true, data: null, message: 'Job deleted' });
});
