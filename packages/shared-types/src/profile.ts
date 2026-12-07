/**
 * Jobseeker profile types shared across the platform.
 *
 * The profile is the structured half of a jobseeker's identity —
 * free-text resume uploads live in the resumes module (Phase 5).
 */

import type { Skill } from './job';

/** Rough highest-education buckets used for filtering and matching. */
export const EDUCATION_LEVELS = [
  'none',
  'secondary',
  'bachelors',
  'masters',
  'doctorate',
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

/** External links a jobseeker can attach to their profile. */
export interface ProfileLinks {
  linkedin?: string;
  github?: string;
  website?: string;
}

/** Public-facing jobseeker profile. */
export interface JobseekerProfileDTO {
  id: string;
  userId: string;
  headline: string | null;
  summary: string | null;
  location: string | null;
  phone: string | null;
  /** Total years of professional experience (0 when unset). */
  experienceYears: number;
  educationLevel: EducationLevel | null;
  links: ProfileLinks;
  skills: Skill[];
  createdAt: string;
  updatedAt: string;
}
