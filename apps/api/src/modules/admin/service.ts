/**
 * Admin business rules (Phase 7): platform stats, user moderation,
 * the company verification queue, and job moderation. All queries are
 * read-only except user suspend/reactivate.
 */

import type {
  AdminJobDTO,
  AdminStatsDTO,
  AdminUserDTO,
  ApplicationStatus,
  CompanyDTO,
  Paginated,
} from '@recruit/shared-types';
import { APPLICATION_STATUSES } from '@recruit/shared-types';
import { fn, col, Op, type WhereOptions } from 'sequelize';
import { Application, Company, Job, Payment, User } from '../../database/models';
import { AppError } from '../../utils/AppError';
import { isUuid } from '../../utils/is-uuid';
import * as companyService from '../companies/service';
import type { ListCompaniesInput, ListJobsInput, ListUsersInput } from './schemas';

/** Attributes safe to expose for admin user rows (never the hash). */
const USER_ATTRIBUTES = ['id', 'email', 'name', 'role', 'status', 'createdAt'] as const;

function toAdminUserDTO(user: User): AdminUserDTO {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * Platform-wide totals plus the application funnel — one query per
 * number (fine at demo scale; an event-sourced metrics table is the
 * upgrade path once traffic justifies it).
 */
export async function stats(): Promise<AdminStatsDTO> {
  const [users, jobseekers, employers, admins, companies, pendingCompanies, jobs, publishedJobs, applications, hires, revenue, funnelRows] =
    await Promise.all([
      User.count(),
      User.count({ where: { role: 'jobseeker' } }),
      User.count({ where: { role: 'employer' } }),
      User.count({ where: { role: 'admin' } }),
      Company.count(),
      Company.count({ where: { status: 'pending' } }),
      Job.count(),
      Job.count({ where: { status: 'published' } }),
      Application.count(),
      Application.count({ where: { status: 'hired' } }),
      Payment.sum('amount', { where: { status: 'paid' } }),
      Application.findAll({
        attributes: ['status', [fn('count', col('id')), 'count']],
        group: ['status'],
      }),
    ]);

  const funnel = Object.fromEntries(APPLICATION_STATUSES.map((status) => [status, 0])) as Record<ApplicationStatus, number>;
  for (const row of funnelRows) {
    const status = row.status as ApplicationStatus;
    if (status in funnel) funnel[status] = Number(row.get('count'));
  }

  return {
    totals: {
      users,
      jobseekers,
      employers,
      admins,
      companies,
      pendingCompanies,
      jobs,
      publishedJobs,
      applications,
      hires,
      revenue: Number(revenue ?? 0),
    },
    funnel,
  };
}

/** Newest accounts for the dashboard feed. */
export async function recentUsers(limit = 5): Promise<AdminUserDTO[]> {
  const rows = await User.findAll({
    attributes: [...USER_ATTRIBUTES],
    order: [['createdAt', 'DESC']],
    limit,
  });
  return rows.map(toAdminUserDTO);
}

/** Paginated user directory with role/status/name filters. */
export async function listUsers(query: ListUsersInput): Promise<Paginated<AdminUserDTO>> {
  const conditions: WhereOptions[] = [];
  if (query.role) conditions.push({ role: query.role });
  if (query.status) conditions.push({ status: query.status });
  if (query.q) {
    conditions.push({
      [Op.or]: [
        { name: { [Op.iLike]: `%${query.q}%` } },
        { email: { [Op.iLike]: `%${query.q}%` } },
      ],
    });
  }

  const { rows, count } = await User.findAndCountAll({
    where: conditions.length > 0 ? { [Op.and]: conditions } : undefined,
    attributes: [...USER_ATTRIBUTES],
    order: [['createdAt', 'DESC']],
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  return {
    items: rows.map(toAdminUserDTO),
    meta: {
      total: count,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(count / query.pageSize)),
    },
  };
}

/** Suspend or reactivate an account (suspended users cannot log in). */
export async function setUserStatus(
  adminId: string,
  userId: string,
  status: 'active' | 'suspended',
): Promise<AdminUserDTO> {
  if (!isUuid(userId)) throw new AppError('User not found', 404);
  const user = await User.findByPk(userId, { attributes: [...USER_ATTRIBUTES] });
  if (!user) throw new AppError('User not found', 404);
  if (user.id === adminId) throw new AppError('You cannot suspend your own account', 400);

  user.status = status;
  await user.save();
  return toAdminUserDTO(user);
}

/** Verification queue (and the rest of the company directory). */
export async function listCompanies(query: ListCompaniesInput): Promise<Paginated<CompanyDTO>> {
  const conditions: WhereOptions[] = [];
  if (query.status) conditions.push({ status: query.status });

  const { rows, count } = await Company.findAndCountAll({
    where: conditions.length > 0 ? { [Op.and]: conditions } : undefined,
    order: [['createdAt', 'DESC']],
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
  });

  return {
    items: rows.map(companyService.toCompanyDTO),
    meta: {
      total: count,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(count / query.pageSize)),
    },
  };
}

/**
 * Job moderation view: every listing across all companies, with the
 * application count per job (fetched in one grouped query for the page).
 */
export async function listJobs(query: ListJobsInput): Promise<Paginated<AdminJobDTO>> {
  const conditions: WhereOptions[] = [];
  if (query.status) conditions.push({ status: query.status });
  if (query.q) conditions.push({ title: { [Op.iLike]: `%${query.q}%` } });

  const { rows, count } = await Job.findAndCountAll({
    where: conditions.length > 0 ? { [Op.and]: conditions } : undefined,
    include: [{ model: Company, as: 'company', attributes: ['id', 'name'] }],
    order: [['createdAt', 'DESC']],
    limit: query.pageSize,
    offset: (query.page - 1) * query.pageSize,
    distinct: true,
  });

  const applicationCounts = new Map<string, number>();
  if (rows.length > 0) {
    const grouped = await Application.findAll({
      attributes: ['jobId', [fn('count', col('id')), 'count']],
      where: { jobId: rows.map((job) => job.id) },
      group: ['jobId'],
    });
    for (const row of grouped) applicationCounts.set(row.jobId, Number(row.get('count')));
  }

  return {
    items: rows.map((job) => ({
      jobId: job.id,
      title: job.title,
      status: job.status,
      views: job.viewCount,
      applications: applicationCounts.get(job.id) ?? 0,
      company: job.company ? { id: job.company.id, name: job.company.name } : null,
      createdAt: job.createdAt.toISOString(),
    })),
    meta: {
      total: count,
      page: query.page,
      pageSize: query.pageSize,
      totalPages: Math.max(1, Math.ceil(count / query.pageSize)),
    },
  };
}
