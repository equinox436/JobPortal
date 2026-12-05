import { Router } from 'express';

const router = Router();

/**
 * Employers module — Phase 4.
 *
 * Planned endpoints:
 *   GET   /api/v1/employers/me
 *   GET   /api/v1/employers/companies          companies this user belongs to
 *   POST  /api/v1/employers/invitations        invite a team member
 *   POST  /api/v1/employers/invitations/accept
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'employers module not implemented yet (Phase 4)' });
});

export default router;
