import { Router } from 'express';

const router = Router();

/**
 * Jobs module — Phase 4.
 *
 * Planned endpoints:
 *   GET    /api/v1/jobs                     search + filters (title, location,
 *                                           salary, skills, type, remote)
 *   GET    /api/v1/jobs/:id
 *   POST   /api/v1/companies/:id/jobs       create (authorized members only)
 *   PUT    /api/v1/jobs/:id
 *   DELETE /api/v1/jobs/:id
 *   POST   /api/v1/jobs/:id/publish
 *   POST   /api/v1/jobs/:id/save            (jobseeker saved jobs)
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'jobs module not implemented yet (Phase 4)' });
});

export default router;
