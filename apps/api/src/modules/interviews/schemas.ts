import { z } from 'zod';
import { INTERVIEW_RESULTS, INTERVIEW_STATUSES, INTERVIEW_TYPES } from '@recruit/shared-types';

export const scheduleInterviewSchema = z.object({
  applicationId: z.string().uuid(),
  type: z.enum(INTERVIEW_TYPES),
  scheduledAt: z.coerce.date(),
  durationMinutes: z.coerce.number().int().min(15).max(480).default(45),
  location: z.string().trim().min(3, 'Add a meeting link or address').max(255).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;

export const listInterviewsSchema = z.object({
  status: z.enum(INTERVIEW_STATUSES).optional(),
  /** Narrow to one application's rounds (detail view). */
  applicationId: z.string().uuid().optional(),
  /** true = upcoming only, false = past only, omitted = everything. */
  upcoming: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === 'true')),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export type ListInterviewsInput = z.infer<typeof listInterviewsSchema>;

export const updateInterviewSchema = z
  .object({
    type: z.enum(INTERVIEW_TYPES).optional(),
    scheduledAt: z.coerce.date().optional(),
    durationMinutes: z.coerce.number().int().min(15).max(480).optional(),
    location: z.string().trim().min(3).max(255).optional(),
    notes: z.string().trim().max(2000).optional(),
    /** Reschedule keeps "scheduled"; cancel is the only status change here. */
    status: z.enum(['scheduled', 'cancelled']).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: 'Provide at least one field to update',
  });

export type UpdateInterviewInput = z.infer<typeof updateInterviewSchema>;

export const interviewFeedbackSchema = z.object({
  result: z.enum(INTERVIEW_RESULTS),
  feedback: z.string().trim().max(2000).optional(),
});

export type InterviewFeedbackInput = z.infer<typeof interviewFeedbackSchema>;
