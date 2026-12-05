import { Router } from 'express';

const router = Router();

/**
 * Authentication module — Phase 3.
 *
 * Planned endpoints:
 *   POST /api/v1/auth/register     jobseeker / employer registration
 *   POST /api/v1/auth/login        email + password → JWT cookies
 *   POST /api/v1/auth/logout       clear refresh cookie, revoke token
 *   POST /api/v1/auth/refresh      rotate refresh token
 *   GET  /api/v1/auth/me           current session
 *   POST /api/v1/auth/forgot-password
 *   POST /api/v1/auth/reset-password
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'auth module not implemented yet (Phase 3)' });
});

export default router;
