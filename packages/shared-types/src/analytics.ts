/**
 * Analytics DTOs (Phase 7) — admin platform stats and employer hiring
 * stats. Numbers are computed by Express from the relational data; no
 * event pipeline yet (upgrade path: append-only metrics table).
 */

import type { ApplicationStatus } from './application';
import type { UserRole, UserStatus } from './roles';

export interface AdminStatsDTO {
  totals: {
    users: number;
    jobseekers: number;
    employers: number;
    admins: number;
    companies: number;
    pendingCompanies: number;
    jobs: number;
    publishedJobs: number;
    applications: number;
    hires: number;
    /** Sum of confirmed payments (NPR). */
    revenue: number;
  };
  /** Platform-wide application pipeline distribution. */
  funnel: Record<ApplicationStatus, number>;
}

/** Admin user row (never exposes password hashes). */
export interface AdminUserDTO {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
}

/** Admin job-moderation row (job + company + interest counts). */
export interface AdminJobDTO {
  jobId: string;
  title: string;
  status: string;
  views: number;
  applications: number;
  company: { id: string; name: string } | null;
  createdAt: string;
}

export interface EmployerAnalyticsDTO {
  totals: {
    jobs: number;
    publishedJobs: number;
    views: number;
    applications: number;
    interviews: number;
    hired: number;
  };
  /** Pipeline distribution across the company's jobs. */
  funnel: Record<ApplicationStatus, number>;
  perJob: Array<{
    jobId: string;
    title: string;
    status: string;
    views: number;
    applications: number;
    hired: number;
  }>;
}
