/**
 * Application (candidate → job) lifecycle types shared across the platform.
 *
 * Status transitions (enforced by the backend):
 *   applied → under_review → shortlisted → interview_scheduled
 *           → interview_completed → hired | rejected
 *
 * "applied" and "under_review" may also go directly to "rejected".
 */

export const APPLICATION_STATUSES = [
  'applied',
  'under_review',
  'shortlisted',
  'interview_scheduled',
  'interview_completed',
  'hired',
  'rejected',
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Allowed transitions — single source of truth for backend validation. */
export const APPLICATION_STATUS_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  applied: ['under_review', 'rejected'],
  under_review: ['shortlisted', 'rejected'],
  shortlisted: ['interview_scheduled', 'rejected'],
  interview_scheduled: ['interview_completed', 'rejected'],
  interview_completed: ['hired', 'rejected'],
  hired: [],
  rejected: [],
};

export function canTransition(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return APPLICATION_STATUS_TRANSITIONS[from].includes(to);
}

/** Candidate summary embedded in application responses. */
export interface ApplicationCandidate {
  id: string;
  name: string;
  email: string;
  headline?: string | null;
  location?: string | null;
}

/** Job summary embedded in application responses. */
export interface ApplicationJobSummary {
  id: string;
  title: string;
  companyId: string;
  company?: { id: string; name: string; slug: string };
}

/** Resume reference attached to an application. */
export interface ApplicationResumeRef {
  id: string;
  originalName: string;
  mimeType: string;
  size: number;
  /** Authenticated download endpoint. */
  downloadUrl: string;
}

/** An application submitted by a candidate to a job. */
export interface ApplicationDTO {
  id: string;
  jobId: string;
  candidateId: string;
  resumeId: string | null;
  coverLetter: string | null;
  status: ApplicationStatus;
  job?: ApplicationJobSummary;
  candidate?: ApplicationCandidate;
  resume?: ApplicationResumeRef | null;
  createdAt: string;
  updatedAt: string;
}

/** One entry of the application's status audit trail. */
export interface ApplicationStatusHistoryDTO {
  id: string;
  applicationId: string;
  /** null on the initial "applied" entry. */
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedBy: string;
  changedByName?: string;
  changedAt: string;
}

/** Query-string shape for GET /api/v1/applications(/mine). */
export interface ApplicationListQuery {
  status?: ApplicationStatus;
  /** Employer/admin scope: only applicants of this job. */
  jobId?: string;
  page?: number;
  pageSize?: number;
}

/** A skill match explanation returned by the AI service. */
export interface SkillMatchResult {
  /** 0–100 compatibility score. Decision-support only, not a hiring verdict. */
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  /** Human-readable breakdown, e.g. { skills: 75, experience: 60 }. */
  breakdown?: Record<string, number>;
}
