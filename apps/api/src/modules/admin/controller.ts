/** Admin controllers (Phase 7) — thin: validate → service → render. */

import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/async-handler';
import type {
  ListCompaniesInput,
  ListJobsInput,
  ListUsersInput,
  SetUserStatusInput,
} from './schemas';
import * as service from './service';

function adminId(req: Request): string {
  if (!req.user) throw new AppError('Authentication required', 401);
  return req.user.id;
}

/** GET /api/v1/admin/dashboard — totals, funnel, and queue feeds. */
export const dashboard = asyncHandler(async (_req: Request, res: Response) => {
  const [stats, recentUsers, pendingCompanies] = await Promise.all([
    service.stats(),
    service.recentUsers(5),
    service.listCompanies({ page: 1, pageSize: 5, status: 'pending' }),
  ]);
  res.json({ success: true, data: { stats, recentUsers, pendingCompanies: pendingCompanies.items } });
});

/** GET /api/v1/admin/users */
export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const query = (req.validated?.query ?? { page: 1, pageSize: 20 }) as ListUsersInput;
  const data = await service.listUsers(query);
  res.json({ success: true, data });
});

/** PATCH /api/v1/admin/users/:id/status — suspend / reactivate. */
export const setUserStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status } = (req.validated?.body ?? {}) as SetUserStatusInput;
  const data = await service.setUserStatus(adminId(req), String(req.params.id), status);
  res.json({ success: true, data, message: `User ${status === 'suspended' ? 'suspended' : 'reactivated'}` });
});

/** GET /api/v1/admin/companies — verification queue. */
export const listCompanies = asyncHandler(async (req: Request, res: Response) => {
  const query = (req.validated?.query ?? { page: 1, pageSize: 20 }) as ListCompaniesInput;
  const data = await service.listCompanies(query);
  res.json({ success: true, data });
});

/** GET /api/v1/admin/jobs — platform-wide job moderation. */
export const listJobs = asyncHandler(async (req: Request, res: Response) => {
  const query = (req.validated?.query ?? { page: 1, pageSize: 20 }) as ListJobsInput;
  const data = await service.listJobs(query);
  res.json({ success: true, data });
});
