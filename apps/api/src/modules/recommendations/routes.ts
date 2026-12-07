import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { rankCandidatesQuerySchema, recommendJobsQuerySchema } from './schemas';

const router = Router();

/**
 * Recommendations module — Phase 6 (AI integration).
 *
 * Endpoints:
 *   GET /api/v1/recommendations/jobs         AI-ranked jobs for the caller
 *                                            (jobseeker; excludes jobs they
 *                                            already applied to)
 *   GET /api/v1/recommendations/candidates   ranked applicants for a job
 *                                            (job owner/admin only)
 *
 * The per-job "your match" score lives with the job resource:
 *   GET /api/v1/jobs/:id/match               (jobseeker)
 *
 * Express authenticates the user, loads profile/job/application data,
 * then calls the internal FastAPI service (AI_SERVICE_URL) with the
 * X-Internal-API-Key header. Scores are decision-support information
 * only — every response includes matched/missing skills, a per-criterion
 * breakdown, and an explanation.
 */
router.get(
  '/jobs',
  requireAuth,
  requireRole('jobseeker'),
  validate(recommendJobsQuerySchema, 'query'),
  controller.recommendJobs,
);
router.get(
  '/candidates',
  requireAuth,
  requireRole('employer', 'admin'),
  validate(rankCandidatesQuerySchema, 'query'),
  controller.rankCandidates,
);

export default router;
