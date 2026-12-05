import { Router } from 'express';

const router = Router();

/**
 * Subscriptions module — Phase 7.
 *
 * Planned endpoints:
 *   GET    /api/v1/subscriptions/plans      free / premium / employer plans
 *   GET    /api/v1/subscriptions/me
 *   POST   /api/v1/subscriptions            purchase / upgrade
 *   POST   /api/v1/subscriptions/cancel
 *
 * Expiry checks gate employer features (e.g. job posting limits).
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'subscriptions module not implemented yet (Phase 7)' });
});

export default router;
