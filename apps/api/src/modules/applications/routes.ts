import { Router } from 'express';

const router = Router();

/**
 * Applications module — Phase 5 (ATS pipeline).
 *
 * Planned endpoints:
 *   POST  /api/v1/applications               submit application (resume attached)
 *   GET   /api/v1/applications/me            jobseeker's own applications
 *   GET   /api/v1/applications               employer: applicants for a job
 *   GET   /api/v1/applications/:id           includes status history
 *   PATCH /api/v1/applications/:id/status    transition (validated against
 *                                            APPLICATION_STATUS_TRANSITIONS)
 *   POST  /api/v1/applications/:id/shortlist
 *   GET   /api/v1/applications/:id/history
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'applications module not implemented yet (Phase 5)' });
});

export default router;
