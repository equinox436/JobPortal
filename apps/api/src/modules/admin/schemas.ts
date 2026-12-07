import { z } from 'zod';
import { COMPANY_STATUSES, JOB_STATUSES, USER_ROLES, USER_STATUSES } from '@recruit/shared-types';

const page = z.coerce.number().int().min(1).default(1);
const pageSize = z.coerce.number().int().min(1).max(100).default(20);
const q = z.string().trim().min(1).max(100).optional();

/** GET /api/v1/admin/users?role=&status=&q=&page=&pageSize= */
export const listUsersSchema = z.object({
  page,
  pageSize,
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
  q,
});
export type ListUsersInput = z.infer<typeof listUsersSchema>;

/** PATCH /api/v1/admin/users/:id/status */
export const setUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended']),
});
export type SetUserStatusInput = z.infer<typeof setUserStatusSchema>;

/** GET /api/v1/admin/companies?status=&page=&pageSize= */
export const listCompaniesSchema = z.object({
  page,
  pageSize,
  status: z.enum(COMPANY_STATUSES).optional(),
});
export type ListCompaniesInput = z.infer<typeof listCompaniesSchema>;

/** GET /api/v1/admin/jobs?status=&q=&page=&pageSize= */
export const listJobsSchema = z.object({
  page,
  pageSize,
  status: z.enum(JOB_STATUSES).optional(),
  q,
});
export type ListJobsInput = z.infer<typeof listJobsSchema>;
