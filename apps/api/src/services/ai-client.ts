/**
 * Thin client for the internal FastAPI AI service (Phase 6).
 *
 * Express owns the database: it loads profiles/jobs/applications, maps
 * them to the AI service's snake_case contracts, and joins the scores
 * back onto full DTOs. The service is private — every request carries
 * the shared X-Internal-API-Key header.
 *
 * Any failure (network, timeout, upstream error) degrades the same way:
 * AiUnavailableError → 503, so a down AI service never breaks a page.
 */

import type { JobMatchDTO, MatchBreakdownDTO, SkillMatchDTO } from '@recruit/shared-types';
import { config } from '../config';
import { AppError } from '../utils/AppError';

/** The AI service is unreachable or answered with an error. */
export class AiUnavailableError extends AppError {
  constructor(message = 'AI matching is temporarily unavailable — please try again shortly') {
    super(message, 503);
    this.name = 'AiUnavailableError';
  }
}

/** Job payload as FastAPI expects it (see ai-service app/schemas/common.py). */
export interface AiJobProfile {
  id: string;
  title: string;
  required_skills: string[];
  min_experience_years: number;
  required_education: string | null;
  location: string | null;
  remote_ok: boolean;
}

/** Candidate payload as FastAPI expects it. */
export interface AiCandidateProfile {
  id: string;
  skills: string[];
  experience_years: number;
  education: string | null;
  preferred_locations: string[];
  desired_titles: string[];
}

/** camelCase results after mapping the snake_case wire format. */
export interface AiRecommendedJob {
  jobId: string;
  score: number;
  skillMatch: SkillMatchDTO;
  explanation: string;
}

export interface AiRankedCandidate {
  candidateId: string;
  rank: number;
  score: number;
  skillMatch: SkillMatchDTO;
  breakdown: MatchBreakdownDTO;
  explanation: string;
}

/** One candidate scored against a single job (smart alerts). */
export interface AiMatchedCandidate {
  candidateId: string;
  score: number;
  skillMatch: SkillMatchDTO;
  breakdown: MatchBreakdownDTO;
  explanation: string;
}

interface RawSkillMatch {
  score: number;
  matched_skills: string[];
  missing_skills: string[];
}

interface RawBreakdown {
  skills: number;
  experience: number;
  education: number;
}

interface RawRecommendResponse {
  recommendations: Array<{ job_id: string | null; score: number; skill_match: RawSkillMatch; explanation: string }>;
}

interface RawRankResponse {
  ranked: Array<{
    candidate_id: string | null;
    rank: number;
    score: number;
    skill_match: RawSkillMatch;
    breakdown: RawBreakdown;
    explanation: string;
  }>;
}

interface RawMatchResponse {
  score: number;
  skill_match: RawSkillMatch;
  breakdown: RawBreakdown;
  explanation: string;
}

interface RawMatchCandidatesResponse {
  matches: Array<{
    candidate_id: string | null;
    score: number;
    skill_match: RawSkillMatch;
    breakdown: RawBreakdown;
    explanation: string;
  }>;
}

function toSkillMatch(raw: RawSkillMatch): SkillMatchDTO {
  return { score: raw.score, matchedSkills: raw.matched_skills, missingSkills: raw.missing_skills };
}

function toBreakdown(raw: RawBreakdown): MatchBreakdownDTO {
  return { skills: raw.skills, experience: raw.experience, education: raw.education };
}

const TIMEOUT_MS = 5000;

async function postAi<T>(path: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${config.ai.serviceUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-API-Key': config.ai.internalApiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new AiUnavailableError();
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof AiUnavailableError) throw err;
    // Network failure, timeout, or malformed body — all degrade to 503.
    throw new AiUnavailableError();
  } finally {
    clearTimeout(timer);
  }
}

export const aiClient = {
  /** Overall compatibility of one job with one candidate. */
  async matchJob(job: AiJobProfile, candidate: AiCandidateProfile): Promise<JobMatchDTO> {
    const raw = await postAi<RawMatchResponse>('/ai/match/jobs', { job, candidate });
    return {
      score: raw.score,
      skillMatch: toSkillMatch(raw.skill_match),
      breakdown: toBreakdown(raw.breakdown),
      explanation: raw.explanation,
    };
  },

  /** A whole set of candidates scored against one job (smart alerts). */
  async matchCandidates(
    job: AiJobProfile,
    candidates: AiCandidateProfile[],
  ): Promise<AiMatchedCandidate[]> {
    const raw = await postAi<RawMatchCandidatesResponse>('/ai/match/candidates', { job, candidates });
    return raw.matches
      .filter((item) => item.candidate_id !== null)
      .map((item) => ({
        candidateId: item.candidate_id as string,
        score: item.score,
        skillMatch: toSkillMatch(item.skill_match),
        breakdown: toBreakdown(item.breakdown),
        explanation: item.explanation,
      }));
  },

  /** Content-based job recommendations, best fit first. */
  async recommendJobs(
    candidate: AiCandidateProfile,
    jobs: AiJobProfile[],
    topN: number,
  ): Promise<AiRecommendedJob[]> {
    const raw = await postAi<RawRecommendResponse>('/ai/recommend/jobs', {
      candidate,
      jobs,
      top_n: topN,
    });
    return raw.recommendations
      .filter((item) => item.job_id !== null)
      .map((item) => ({
        jobId: item.job_id as string,
        score: item.score,
        skillMatch: toSkillMatch(item.skill_match),
        explanation: item.explanation,
      }));
  },

  /** Applicants ordered best-first with 1-based ranks and breakdowns. */
  async rankCandidates(
    job: AiJobProfile,
    candidates: AiCandidateProfile[],
  ): Promise<AiRankedCandidate[]> {
    const raw = await postAi<RawRankResponse>('/ai/rank/candidates', { job, candidates });
    return raw.ranked
      .filter((item) => item.candidate_id !== null)
      .map((item) => ({
        candidateId: item.candidate_id as string,
        rank: item.rank,
        score: item.score,
        skillMatch: toSkillMatch(item.skill_match),
        breakdown: toBreakdown(item.breakdown),
        explanation: item.explanation,
      }));
  },
};
