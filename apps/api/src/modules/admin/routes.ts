import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';

const router = Router();

/**
 * Admin module — Phase 7 (dashboard, moderation, analytics).
 *
 * Planned endpoints (all admin-only):
 *   GET  /api/v1/admin/dashboard
 *   GET  /api/v1/admin/users
 *   PATCH /api/v1/admin/users/:id/status      suspend / reactivate
 *   GET  /api/v1/admin/companies              verification queue
 *   POST /api/v1/admin/companies/:id/verify
 *   GET  /api/v1/admin/jobs                   job moderation
 *   GET  /api/v1/admin/reports
 *   GET  /api/v1/admin/analytics
 */
router.get('/', requireAuth, requireRole('admin'), (_req, res) => {
  res.status(501).json({ success: false, message: 'admin module not implemented yet (Phase 7)' });
});

export default router;
