/**
 * AI scoring DTOs (Phase 6) — produced by Express after calling the
 * internal FastAPI service (X-Internal-API-Key).
 *
 * Scores are decision-support information, never an automated hiring
 * verdict: every DTO exposes the matched/missing criteria and an
 * explanation so both sides can inspect and correct the underlying data.
 */

import type { JobDTO } from './job';

/** A job's required skills compared with a candidate's skills. */
export interface SkillMatchDTO {
  /** 0–100 percentage. */
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
}

/** Per-criterion scores behind an overall match score. */
export interface MatchBreakdownDTO {
  skills: number;
  experience: number;
  education: number;
}

/** Overall compatibility for one job ↔ one candidate. */
export interface JobMatchDTO {
  /** 0–100 weighted score. */
  score: number;
  skillMatch: SkillMatchDTO;
  breakdown: MatchBreakdownDTO;
  /** Human-readable summary of why the score was produced. */
  explanation: string;
}

/** A job in the candidate's recommendation feed, best fit first. */
export interface JobRecommendationDTO {
  job: JobDTO;
  score: number;
  skillMatch: SkillMatchDTO;
  explanation: string;
}

/** An applicant positioned by the ranking algorithm for one job. */
export interface RankedCandidateDTO {
  applicationId: string;
  candidate: {
    id: string;
    name: string;
    email: string;
    headline: string | null;
  };
  /** 1-based rank within this job's applicant pool. */
  rank: number;
  score: number;
  skillMatch: SkillMatchDTO;
  breakdown: MatchBreakdownDTO;
  explanation: string;
}
