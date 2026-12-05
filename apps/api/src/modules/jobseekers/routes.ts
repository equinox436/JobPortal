import { Router } from 'express';

const router = Router();

/**
 * Jobseekers module — Phase 4 (profile) / Phase 5 (history).
 *
 * Planned endpoints:
 *   GET   /api/v1/jobseekers/profile
 *   PUT   /api/v1/jobseekers/profile
 *   GET   /api/v1/jobseekers/profile/skills
 *   POST  /api/v1/jobseekers/profile/skills
 *   GET   /api/v1/jobseekers/applications
 *   GET   /api/v1/jobseekers/saved-jobs
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'jobseekers module not implemented yet (Phase 4)' });
});

export default router;
