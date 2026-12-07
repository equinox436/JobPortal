/**
 * Recommendation business rules (Phase 6 — AI integration).
 *
 * Express owns the database: this service loads profile / job /
 * application data, maps it into the FastAPI service's contracts, and
 * joins the returned scores back onto full DTOs. Scoring itself lives
 * in apps/ai-service (explainable, decision-support only).
 *
 * Failures in the AI service surface as AiUnavailableError (503) from
 * the client — never as partial/garbage scores.
 */

import type {
  EducationLevel,
  ExperienceLevel,
  JobMatchDTO,
  JobRecommendationDTO,
  RankedCandidateDTO,
} from '@recruit/shared-types';
import type { Order } from 'sequelize';
import {
  Application,
  Company,
  Job,
  JobseekerProfile,
  Skill,
  User,
} from '../../database/models';
import { aiClient, type AiCandidateProfile, type AiJobProfile } from '../../services/ai-client';
import { AppError } from '../../utils/AppError';
import { isUuid } from '../../utils/is-uuid';
import * as jobService from '../jobs/service';
import { notifyLater } from '../notifications/service';

/** experienceLevel → years the scoring algorithm treats as the floor. */
const MIN_EXPERIENCE_YEARS: Record<ExperienceLevel, number> = {
  entry: 0,
  junior: 1,
  mid: 3,
  senior: 5,
  lead: 8,
  executive: 12,
};

/** Platform education buckets → the AI service's ordered vocabulary. */
const AI_EDUCATION: Record<EducationLevel, string> = {
  none: 'none',
  secondary: 'secondary',
  bachelors: 'bachelor',
  masters: 'master',
  doctorate: 'doctorate',
};

/** Recent published jobs considered for scoring (bounded pool). */
const RECOMMENDATION_POOL = 100;

/** Job row → the AI service's job contract. */
function toAiJob(job: Job, skills: Skill[]): AiJobProfile {
  return {
    id: job.id,
    title: job.title,
    required_skills: skills.map((skill) => skill.name),
    min_experience_years: MIN_EXPERIENCE_YEARS[job.experienceLevel] ?? 0,
    // The job form has no education requirement yet → no criterion to meet.
    required_education: null,
    location: job.location,
    remote_ok: job.workplace === 'remote',
  };
}

/** Profile row (+ loaded skills) → the AI service's candidate contract. */
function toAiCandidate(userId: string, profile: JobseekerProfile | null | undefined): AiCandidateProfile {
  return {
    id: userId,
    // Sorted here: the include has no order clause, and a stable order
    // keeps the AI payload (and its tests) deterministic.
    skills: (profile?.skills ?? [])
      .map((skill) => skill.name)
      .sort((a, b) => a.localeCompare(b)),
    experience_years: profile?.experienceYears ?? 0,
    education: profile?.educationLevel ? AI_EDUCATION[profile.educationLevel as EducationLevel] : null,
    preferred_locations: profile?.location ? [profile.location] : [],
    desired_titles: [],
  };
}

/** The caller's own profile, loaded with its skill set (no row created). */
async function candidateFor(userId: string): Promise<AiCandidateProfile> {
  const profile = await JobseekerProfile.findOne({
    where: { userId },
    include: [{ model: Skill, as: 'skills', attributes: ['name'] }],
  });
  return toAiCandidate(userId, profile);
}

export interface JobRecommendations {
  items: JobRecommendationDTO[];
  /** False when the profile has no skills yet (UI shows a hint). */
  profileComplete: boolean;
}

/**
 * Recommended jobs for a jobseeker: published listings of verified
 * companies, excluding jobs they already applied to, scored by the AI
 * service and returned best-fit first.
 */
export async function recommendJobsFor(
  viewer: { id: string },
  topN: number,
): Promise<JobRecommendations> {
  const candidate = await candidateFor(viewer.id);
  const profileComplete = candidate.skills.length > 0;

  const jobs = await Job.findAll({
    where: { status: 'published' },
    include: [
      {
        model: Company,
        as: 'company',
        attributes: [...jobService.COMPANY_ATTRIBUTES],
        required: true,
        where: { status: 'active' },
      },
    ],
    order: [['publishedAt', 'DESC']] as Order,
    limit: RECOMMENDATION_POOL,
  });
  if (jobs.length === 0) return { items: [], profileComplete };

  const skillsByJob = await jobService.skillsByJobIds(jobs.map((job) => job.id));

  // Never recommend a job the candidate already applied to.
  const applied = await Application.findAll({
    where: { candidateId: viewer.id },
    attributes: ['jobId'],
  });
  const appliedIds = new Set(applied.map((row) => row.jobId));
  const pool = jobs.filter((job) => !appliedIds.has(job.id));
  if (pool.length === 0) return { items: [], profileComplete };

  const results = await aiClient.recommendJobs(
    candidate,
    pool.map((job) => toAiJob(job, skillsByJob.get(job.id) ?? [])),
    topN,
  );

  const byId = new Map(pool.map((job) => [job.id, job]));
  const items: JobRecommendationDTO[] = [];
  for (const result of results) {
    const job = byId.get(result.jobId);
    if (!job) continue;
    items.push({
      job: jobService.toJobDTO(job, skillsByJob.get(job.id) ?? []),
      score: result.score,
      skillMatch: result.skillMatch,
      explanation: result.explanation,
    });
  }
  return { items, profileComplete };
}

/**
 * Ranked applicants for one of the caller's jobs. Ownership mirrors the
 * applications module: outsiders get 404 (applicant existence is secret,
 * even for published listings — unlike the public job detail).
 */
export async function rankApplicants(
  viewer: { id: string; role: string },
  jobId: string,
): Promise<RankedCandidateDTO[]> {
  const job = isUuid(jobId)
    ? await Job.findByPk(jobId, {
        include: [{ model: Company, as: 'company', attributes: [...jobService.COMPANY_ATTRIBUTES] }],
      })
    : null;
  if (!job || !job.company) throw new AppError('Job not found', 404);

  const isOwner = job.company.createdBy === viewer.id;
  const isAdmin = viewer.role === 'admin';
  if (!isOwner && !isAdmin) throw new AppError('Job not found', 404);

  const applications = await Application.findAll({
    where: { jobId: job.id },
    include: [
      {
        model: User,
        as: 'candidate',
        include: [
          {
            model: JobseekerProfile,
            as: 'profile',
            include: [{ model: Skill, as: 'skills', attributes: ['name'] }],
          },
        ],
      },
    ],
    order: [['createdAt', 'ASC']] as Order,
  });
  if (applications.length === 0) return [];

  const skills = (await jobService.skillsByJobIds([job.id])).get(job.id) ?? [];
  const ranked = await aiClient.rankCandidates(
    toAiJob(job, skills),
    applications.map((application) => toAiCandidate(application.candidateId, application.candidate?.profile)),
  );

  const byCandidate = new Map(applications.map((application) => [application.candidateId, application]));
  const items: RankedCandidateDTO[] = [];
  for (const entry of ranked) {
    const application = byCandidate.get(entry.candidateId);
    if (!application) continue;
    items.push({
      applicationId: application.id,
      candidate: {
        id: application.candidateId,
        name: application.candidate?.name ?? 'Candidate',
        email: application.candidate?.email ?? '',
        headline: application.candidate?.profile?.headline ?? null,
      },
      rank: entry.rank,
      score: entry.score,
      skillMatch: entry.skillMatch,
      breakdown: entry.breakdown,
      explanation: entry.explanation,
    });
  }
  return items;
}

/**
 * The caller's compatibility with one job (job detail "your match"
 * card). Visibility matches the public detail: drafts and inactive
 * companies stay hidden (the route already requires the jobseeker role).
 */
export async function matchJobFor(viewer: { id: string }, jobId: string): Promise<JobMatchDTO> {
  const job = isUuid(jobId)
    ? await Job.findByPk(jobId, {
        include: [{ model: Company, as: 'company', attributes: [...jobService.COMPANY_ATTRIBUTES] }],
      })
    : null;
  if (!job || !job.company) throw new AppError('Job not found', 404);

  const isPublic = job.status === 'published' && job.company.status === 'active';
  if (!isPublic) throw new AppError('Job not found', 404);

  const [candidate, skillsByJob] = await Promise.all([
    candidateFor(viewer.id),
    jobService.skillsByJobIds([job.id]),
  ]);
  return aiClient.matchJob(toAiJob(job, skillsByJob.get(job.id) ?? []), candidate);
}

/** Smart alerts only fire for genuinely strong fits. */
export const SMART_ALERT_THRESHOLD = 70;
/** …and never spam: best 20 fits per published job. */
const SMART_ALERT_MAX = 20;
/** Bounded profile scan per publish (newest profiles first). */
const SMART_ALERT_PROFILE_POOL = 100;

/**
 * Smart job alerts (algorithm #5 delivery, Phase 7): when a job is
 * published, score it against existing jobseeker profiles and notify
 * the best fits (score ≥ SMART_ALERT_THRESHOLD, capped). Called fire-
 * and-forget from the publish hook — a down AI service or empty pool
 * just means no alerts that time (logged, never thrown to the client).
 */
export async function alertAboutNewJob(job: Job): Promise<number> {
  const skillsByJob = await jobService.skillsByJobIds([job.id]);
  const aiJob = toAiJob(job, skillsByJob.get(job.id) ?? []);

  const profiles = await JobseekerProfile.findAll({
    include: [
      { model: Skill, as: 'skills', attributes: ['name'] },
      { model: User, as: 'user', attributes: ['id', 'status'], required: true },
    ],
    order: [['createdAt', 'DESC']] as Order,
    limit: SMART_ALERT_PROFILE_POOL,
  });

  const candidates = profiles
    .filter((profile) => profile.user?.status === 'active' && (profile.skills?.length ?? 0) > 0)
    .map((profile) => toAiCandidate(profile.userId, profile));
  if (candidates.length === 0) return 0;

  const matches = await aiClient.matchCandidates(aiJob, candidates);
  const best = matches
    .filter((match) => match.score >= SMART_ALERT_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, SMART_ALERT_MAX);

  for (const match of best) {
    notifyLater({
      userId: match.candidateId,
      type: 'job_match',
      title: `New job match: ${job.title}`,
      body: `${Math.round(match.score)}% fit — ${match.explanation}`,
      link: `/jobs/${job.id}`,
    });
  }
  return best.length;
}
