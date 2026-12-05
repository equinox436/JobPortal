import { Router } from 'express';

const router = Router();

/**
 * Notifications module — Phase 7.
 *
 * Planned endpoints:
 *   GET   /api/v1/notifications
 *   PATCH /api/v1/notifications/:id/read
 *   PATCH /api/v1/notifications/read-all
 *
 * In-app notifications first; email delivery can be added later.
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'notifications module not implemented yet (Phase 7)' });
});

export default router;
