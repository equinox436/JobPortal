import { Router } from 'express';

const router = Router();

/**
 * Users module — Phase 3.
 *
 * Planned endpoints:
 *   GET    /api/v1/users/me
 *   PATCH  /api/v1/users/me
 *   DELETE /api/v1/users/me          (soft delete / account deletion)
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'users module not implemented yet (Phase 3)' });
});

export default router;
