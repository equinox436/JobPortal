/**
 * Employer analytics (Phase 7): per-company hiring numbers computed
 * from the relational data — totals, the pipeline funnel, and a
 * per-job breakdown. (No event pipeline yet; an append-only metrics
 * table is the upgrade path once volume demands it.)
 */

import type { ApplicationStatus, EmployerAnalyticsDTO } from '@recruit/shared-types';
import { APPLICATION_STATUSES } from '@recruit/shared-types';
import { Application, Company, Interview, Job } from '../../database/models';
import { AppError } from '../../utils/AppError';

function emptyFunnel(): Record<ApplicationStatus, number> {
  return Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0])) as Record<
    ApplicationStatus,
    number
  >;
}

/** The caller company's hiring stats (no company yet → 404). */
export async function analytics(viewerId: string): Promise<EmployerAnalyticsDTO> {
  const company = await Company.findOne({ where: { createdBy: viewerId } });
  if (!company) throw new AppError('Company not found', 404);

  const jobs = await Job.findAll({
    where: { companyId: company.id },
    attributes: ['id', 'title', 'status', 'viewCount'],
  });

  const applications =
    jobs.length > 0
      ? await Application.findAll({
          where: { jobId: jobs.map((job) => job.id) },
          attributes: ['id', 'jobId', 'status'],
        })
      : [];

  const interviews =
    applications.length > 0
      ? await Interview.count({ where: { applicationId: applications.map((row) => row.id) } })
      : 0;

  const funnel = emptyFunnel();
  for (const application of applications) {
    const status = application.status as ApplicationStatus;
    if (status in funnel) funnel[status] += 1;
  }

  const perJob = jobs
    .map((job) => {
      const own = applications.filter((application) => application.jobId === job.id);
      return {
        jobId: job.id,
        title: job.title,
        status: job.status,
        views: job.viewCount,
        applications: own.length,
        hired: own.filter((application) => application.status === 'hired').length,
      };
    })
    .sort((a, b) => b.applications - a.applications);

  return {
    totals: {
      jobs: jobs.length,
      publishedJobs: jobs.filter((job) => job.status === 'published').length,
      views: jobs.reduce((sum, job) => sum + job.viewCount, 0),
      applications: applications.length,
      interviews,
      hired: applications.filter((application) => application.status === 'hired').length,
    },
    funnel,
    perJob,
  };
}
