import { z } from 'zod';
import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  WORKPLACE_TYPES,
} from '@recruit/shared-types';

/** GET /api/v1/jobs — search + filters (everything optional). */
export const jobSearchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional(),
  workplace: z.enum(WORKPLACE_TYPES).optional(),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).optional(),
  /** Comma-separated skill slugs, e.g. "python,react". */
  skills: z.string().max(300).optional(),
  minSalary: z.coerce.number().int().min(0).max(100_000_000).optional(),
  /** Restrict results to one company (id). */
  company: z.string().uuid().optional(),
  sort: z.enum(['recent', 'salary']).default('recent'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type JobSearchInput = z.infer<typeof jobSearchSchema>;

const jobFields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(160),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(20000),
  location: z.string().trim().min(2, 'Location is required').max(120),
  workplace: z.enum(WORKPLACE_TYPES).default('onsite'),
  employmentType: z.enum(EMPLOYMENT_TYPES).default('full_time'),
  experienceLevel: z.enum(EXPERIENCE_LEVELS).default('mid'),
  salaryMin: z.number().int().min(0).max(100_000_000).nullable().optional(),
  salaryMax: z.number().int().min(0).max(100_000_000).nullable().optional(),
  currency: z.string().trim().length(3).default('NPR'),
  salaryPeriod: z.enum(['hour', 'month', 'year']).default('year'),
  skillIds: z.array(z.string().uuid()).max(20, 'A job can list at most 20 skills').default([]),
};

function salaryOrdering(data: { salaryMin?: number | null; salaryMax?: number | null }): boolean {
  return data.salaryMin == null || data.salaryMax == null || data.salaryMin <= data.salaryMax;
}

const orderingError = {
  message: 'Minimum salary cannot exceed maximum salary',
  path: ['salaryMax'],
};

/** POST /api/v1/jobs — creates a draft for the caller's own company. */
export const createJobSchema = z.object(jobFields).refine(salaryOrdering, orderingError);
export type CreateJobInput = z.infer<typeof createJobSchema>;

/** PATCH /api/v1/jobs/:id — partial update; skillIds replaces the set. */
export const updateJobSchema = z.object(jobFields).partial().refine(salaryOrdering, orderingError);
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
