import { z } from 'zod';
import { APPLICATION_STATUSES } from '@recruit/shared-types';

export const createApplicationSchema = z.object({
  jobId: z.string().uuid('jobId must be a UUID'),
  coverLetter: z.string().trim().min(1, 'Cover letter cannot be empty').max(5000).optional(),
  resumeId: z.string().uuid().optional(),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const listApplicationsSchema = z.object({
  status: z.enum(APPLICATION_STATUSES).optional(),
  jobId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListApplicationsInput = z.infer<typeof listApplicationsSchema>;

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES),
});

export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusSchema>;
