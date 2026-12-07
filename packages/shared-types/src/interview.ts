/** Interview scheduling types shared across the platform. */

/** How an interview is conducted. */
export const INTERVIEW_TYPES = ['phone', 'video', 'onsite'] as const;
export type InterviewType = (typeof INTERVIEW_TYPES)[number];

/** Interview lifecycle: scheduled → completed | cancelled. */
export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

/**
 * Outcome recorded with feedback — decision-support information for the
 * employer, never an automated hiring verdict.
 */
export const INTERVIEW_RESULTS = ['passed', 'failed', 'no_show'] as const;
export type InterviewResult = (typeof INTERVIEW_RESULTS)[number];

/** Job summary embedded in interview list responses. */
export interface InterviewJobSummary {
  id: string;
  title: string;
}

/** Candidate summary embedded in interview list responses. */
export interface InterviewCandidateSummary {
  id: string;
  name: string;
  headline?: string | null;
}

/** An interview round attached to an application. */
export interface InterviewDTO {
  id: string;
  applicationId: string;
  type: InterviewType;
  /** ISO timestamp of the scheduled start. */
  scheduledAt: string;
  durationMinutes: number;
  /** Meeting link or physical address (shown to both sides). */
  location: string | null;
  /** Preparation notes shown to the candidate. */
  notes: string | null;
  status: InterviewStatus;
  result: InterviewResult | null;
  /** Employer's private feedback record. */
  feedback: string | null;
  createdAt: string;
  updatedAt: string;
  job?: InterviewJobSummary;
  candidate?: InterviewCandidateSummary;
}
