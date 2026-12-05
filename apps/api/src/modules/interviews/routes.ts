import { Router } from 'express';

const router = Router();

/**
 * Interviews module — Phase 5.
 *
 * Planned endpoints:
 *   POST   /api/v1/interviews               schedule (from shortlisted stage)
 *   GET    /api/v1/interviews               employer view / jobseeker view
 *   PATCH  /api/v1/interviews/:id           reschedule / mark completed
 *   POST   /api/v1/interviews/:id/feedback  interview feedback record
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'interviews module not implemented yet (Phase 5)' });
});

export default router;
