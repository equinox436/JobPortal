/**
 * Job-related types shared across the platform.
 */

/** Employment types for job listings. */
export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'internship', 'temporary'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

/** Workplace arrangement. */
export const WORKPLACE_TYPES = ['onsite', 'hybrid', 'remote'] as const;
export type WorkplaceType = (typeof WORKPLACE_TYPES)[number];

/** Job lifecycle: draft → published → closed/expired. */
export const JOB_STATUSES = ['draft', 'published', 'closed', 'expired'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Experience levels used for filtering and matching. */
export const EXPERIENCE_LEVELS = ['entry', 'junior', 'mid', 'senior', 'lead', 'executive'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

/** A skill as stored in the shared skills dictionary. */
export interface Skill {
  id: string;
  name: string;
  /** Normalized slug used for matching, e.g. "rest-api". */
  slug: string;
  category?: string | null;
}

/** Salary information for a job (NPR-oriented but currency-agnostic). */
export interface SalaryRange {
  min: number;
  max: number;
  /** ISO 4217 code, e.g. "NPR". */
  currency: string;
  period: 'hour' | 'month' | 'year';
}

/** Allowed job status changes (single source of truth, like applications). */
export const JOB_STATUS_TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  draft: ['published'],
  published: ['closed', 'draft'],
  closed: ['published'],
  expired: ['published'],
};

export function canTransitionJobStatus(from: JobStatus, to: JobStatus): boolean {
  return JOB_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Company summary embedded in job responses. */
export type JobCompany = Pick<import('./company').CompanyDTO, 'id' | 'name' | 'slug' | 'logoUrl'>;

/** Public-facing job listing. */
export interface JobDTO {
  id: string;
  title: string;
  description: string;
  location: string;
  workplace: WorkplaceType;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string;
  salaryPeriod: 'hour' | 'month' | 'year';
  status: JobStatus;
  viewCount: number;
  companyId: string;
  company?: JobCompany;
  skills: Skill[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Query-string shape for GET /api/v1/jobs (search + filters). */
export interface JobSearchQuery {
  q?: string;
  location?: string;
  employmentType?: EmploymentType;
  workplace?: WorkplaceType;
  experienceLevel?: ExperienceLevel;
  /** Comma-separated skill slugs, e.g. "python,react". */
  skills?: string;
  minSalary?: number;
  /** Restrict results to one company (id). */
  company?: string;
  sort?: 'recent' | 'salary';
  page?: number;
  pageSize?: number;
}
