import { z } from 'zod';
import { COMPANY_STATUSES } from '@recruit/shared-types';

/** POST /api/v1/companies — an employer creates their (single) company. */
export const createCompanySchema = z.object({
  name: z.string().trim().min(2, 'Company name must be at least 2 characters').max(120),
  description: z.string().trim().max(5000).nullable().optional(),
  website: z.string().trim().url('Website must be a valid URL').max(500).nullable().optional(),
  industry: z.string().trim().max(80).nullable().optional(),
  companySize: z.string().trim().max(30).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  foundedYear: z.number().int().min(1800).max(2100).nullable().optional(),
  logoUrl: z.string().trim().url('Logo must be a valid URL').max(500).nullable().optional(),
});
export type CreateCompanyInput = z.infer<typeof createCompanySchema>;

/**
 * PATCH /api/v1/companies/:id — owners edit basic fields; `status`
 * (moderation) is accepted but rejected for non-admins in the controller.
 */
export const updateCompanySchema = createCompanySchema.partial().extend({
  status: z.enum(COMPANY_STATUSES).optional(),
});
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;

/** GET /api/v1/companies — public directory search. */
export const listCompaniesSchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type ListCompaniesInput = z.infer<typeof listCompaniesSchema>;
