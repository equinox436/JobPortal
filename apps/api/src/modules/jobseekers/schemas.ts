import { z } from 'zod';
import { EDUCATION_LEVELS } from '@recruit/shared-types';

/**
 * PUT /api/v1/jobseekers/profile — full replace of the structured profile
 * (omitted nullable fields are cleared; skills are set separately).
 */
export const updateProfileSchema = z.object({
  headline: z.string().trim().max(160).nullable().optional(),
  summary: z.string().trim().max(5000).nullable().optional(),
  location: z.string().trim().max(120).nullable().optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  experienceYears: z.number().int().min(0).max(60).optional(),
  educationLevel: z.enum(EDUCATION_LEVELS).nullable().optional(),
  links: z
    .object({
      linkedin: z.string().trim().url('Must be a valid URL').max(500).optional(),
      github: z.string().trim().url('Must be a valid URL').max(500).optional(),
      website: z.string().trim().url('Must be a valid URL').max(500).optional(),
    })
    .optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/** PUT /api/v1/jobseekers/profile/skills — replaces the full skill set. */
export const replaceSkillsSchema = z.object({
  skillIds: z.array(z.string().uuid('Invalid skill id')).max(50, 'A profile can list at most 50 skills'),
});
export type ReplaceSkillsInput = z.infer<typeof replaceSkillsSchema>;
