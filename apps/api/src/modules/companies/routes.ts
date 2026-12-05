import { Router } from 'express';

const router = Router();

/**
 * Companies module — Phase 4.
 *
 * Planned endpoints:
 *   POST  /api/v1/companies
 *   GET   /api/v1/companies
 *   GET   /api/v1/companies/:id
 *   PUT   /api/v1/companies/:id
 *   POST  /api/v1/companies/:id/verify         (admin moderation)
 *   GET   /api/v1/companies/:id/members
 *   POST  /api/v1/companies/:id/members
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'companies module not implemented yet (Phase 4)' });
});

export default router;
