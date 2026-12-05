import { Router } from 'express';

const router = Router();

/**
 * Recommendations module — Phase 6. Express authenticates the user, loads
 * profile + job data, then calls the internal FastAPI service
 * (AI_SERVICE_URL) for scoring.
 *
 * Planned endpoints:
 *   GET /api/v1/recommendations/jobs         recommended jobs for me
 *   GET /api/v1/recommendations/candidates   ranked applicants for a job
 *
 * Scores are decision-support information only — expose the underlying
 * matched/missing criteria so both sides can inspect and correct them.
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'recommendations module not implemented yet (Phase 6)' });
});

export default router;
